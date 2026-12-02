package manager

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"time"
)

// Only values changed by this application are owned. The journal lives beside
// the persistent node state, so a reboot must not turn owned values into
// apparently pre-existing values. Paths never come from this file.
type forwardingJournal struct {
	Version int  `json:"version"`
	IPv4    bool `json:"ipv4_owned"`
	IPv6    bool `json:"ipv6_owned"`
}

func (s *Server) journalPath() string {
	return filepath.Join(s.config.StateDir, "exit-node-forwarding.json")
}

func (s *Server) readForwardingJournal(ctx context.Context) (forwardingJournal, error) {
	data, err := os.ReadFile(s.journalPath())
	if os.IsNotExist(err) {
		return forwardingJournal{Version: 1}, nil
	}
	if err != nil {
		return forwardingJournal{}, err
	}
	var journal forwardingJournal
	if err := json.Unmarshal(data, &journal); err != nil || journal.Version != 1 {
		return journal, errors.New(localize(ctx, msgInvalidForwardingJournal))
	}
	return journal, nil
}

func (s *Server) saveForwardingJournal(journal forwardingJournal) error {
	if err := os.MkdirAll(s.config.StateDir, 0700); err != nil {
		return err
	}
	data, err := json.Marshal(journal)
	if err != nil {
		return err
	}
	file, err := os.CreateTemp(s.config.StateDir, ".exit-node-forwarding-")
	if err != nil {
		return err
	}
	name := file.Name()
	defer os.Remove(name)
	if _, err := file.Write(data); err != nil {
		file.Close()
		return err
	}
	if err := file.Sync(); err != nil {
		file.Close()
		return err
	}
	if err := file.Close(); err != nil {
		return err
	}
	return os.Rename(name, s.journalPath())
}

func (s *Server) exitNodeAdvertised(ctx context.Context) (bool, error) {
	result, err := s.runner.Run(ctx, "get", "advertise-exit-node")
	if err != nil {
		return false, errors.New(commandMessage(ctx, result, err))
	}
	switch strings.TrimSpace(string(result.Stdout)) {
	case "true":
		return true, nil
	case "false":
		return false, nil
	default:
		return false, errors.New(localize(ctx, msgAdvertisementUnverified))
	}
}

func readForwarding(ctx context.Context, path string) (string, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return "", err
	}
	value := strings.TrimSpace(string(data))
	if value != "0" && value != "1" {
		return "", fmt.Errorf(localize(ctx, msgInvalidForwarding), value)
	}
	return value, nil
}

func writeForwarding(ctx context.Context, path, value string) error {
	// Do not create a substitute regular file if a kernel sysctl is absent.
	file, err := os.OpenFile(path, os.O_WRONLY|os.O_TRUNC, 0)
	if err != nil {
		return err
	}
	_, writeErr := file.WriteString(value + "\n")
	closeErr := file.Close()
	if writeErr != nil {
		return writeErr
	}
	if closeErr != nil {
		return closeErr
	}
	actual, err := readForwarding(ctx, path)
	if err != nil {
		return err
	}
	if actual != value {
		return errors.New(localize(ctx, msgForwardingNotApplied))
	}
	return nil
}

func (s *Server) prepareForwarding(ctx context.Context, journal *forwardingJournal) ([]string, error) {
	warnings := []string{}
	for _, item := range []struct {
		path, name string
		owned      *bool
		optional   bool
	}{
		{s.config.IPv4ForwardPath, "IPv4", &journal.IPv4, false},
		{s.config.IPv6ForwardPath, "IPv6", &journal.IPv6, true},
	} {
		value, err := readForwarding(ctx, item.path)
		if item.optional && os.IsNotExist(err) {
			warnings = append(warnings, localize(ctx, msgNoIPv6Forwarding))
			continue
		}
		if err != nil {
			return warnings, fmt.Errorf(localize(ctx, msgReadForwardingFailed), item.name, err)
		}
		if value == "1" {
			continue
		}
		*item.owned = true
		// Persist ownership before changing the global kernel value.
		if err := s.saveForwardingJournal(*journal); err != nil {
			return warnings, fmt.Errorf(localize(ctx, msgSaveJournalFailed), err)
		}
		if err := writeForwarding(ctx, item.path, "1"); err != nil {
			return warnings, fmt.Errorf(localize(ctx, msgEnableForwardingFailed), item.name, err)
		}
	}
	return warnings, nil
}

func (s *Server) forwardingInUse(ctx context.Context) (bool, error) {
	for _, setting := range []string{"advertise-routes", "advertise-connector"} {
		result, err := s.runner.Run(ctx, "get", setting)
		if err != nil {
			return true, errors.New(commandMessage(ctx, result, err))
		}
		value := strings.TrimSpace(string(result.Stdout))
		if setting == "advertise-routes" && value != "" {
			return true, nil
		}
		if setting == "advertise-connector" {
			if value == "true" {
				return true, nil
			}
			if value != "false" {
				return true, errors.New(localize(ctx, msgConnectorUnverified))
			}
		}
	}
	// Bridges are commonly owned by Docker, VMs, and NAS network services.
	// Their global forwarding must not be disabled by this application's toggle.
	entries, err := os.ReadDir(s.config.NetworkClassPath)
	if err != nil {
		return true, err
	}
	for _, entry := range entries {
		if info, err := os.Stat(filepath.Join(s.config.NetworkClassPath, entry.Name(), "bridge")); err == nil && info.IsDir() {
			return true, nil
		}
	}
	return false, nil
}

func (s *Server) releaseForwarding(ctx context.Context, journal *forwardingJournal) []string {
	if !journal.IPv4 && !journal.IPv6 {
		return []string{}
	}
	used, err := s.forwardingInUse(ctx)
	if used {
		if err != nil {
			return []string{fmt.Sprintf(localize(ctx, msgRoutingUnverified), err)}
		}
		// The remaining routing service takes responsibility for global forwarding.
		journal.IPv4, journal.IPv6 = false, false
		if err := s.saveForwardingJournal(*journal); err != nil {
			return []string{fmt.Sprintf(localize(ctx, msgRoutingJournalFailed), err)}
		}
		return []string{localize(ctx, msgForwardingInUse)}
	}
	warnings := []string{}
	for _, item := range []struct {
		path, name string
		owned      *bool
	}{
		{s.config.IPv4ForwardPath, "IPv4", &journal.IPv4},
		{s.config.IPv6ForwardPath, "IPv6", &journal.IPv6},
	} {
		if !*item.owned {
			continue
		}
		if err := writeForwarding(ctx, item.path, "0"); err != nil && !os.IsNotExist(err) {
			warnings = append(warnings, fmt.Sprintf(localize(ctx, msgRestoreForwardingFailed), item.name, err))
			continue
		}
		*item.owned = false
	}
	if err := s.saveForwardingJournal(*journal); err != nil {
		warnings = append(warnings, fmt.Sprintf(localize(ctx, msgWriteJournalFailed), err))
	}
	return warnings
}

type exitNodeRollbackError struct {
	error
	state string
}

func (e *exitNodeRollbackError) Unwrap() error {
	return e.error
}

func (s *Server) setExitNode(ctx context.Context, enabled bool) ([]string, error) {
	unlock, err := s.lockNetworkMutation(ctx)
	if err != nil {
		return nil, err
	}
	defer unlock()
	if !enabled {
		result, err := s.runner.Run(ctx, "set", "--advertise-exit-node=false")
		if err != nil {
			return nil, errors.New(commandMessage(ctx, result, err))
		}
		advertised, err := s.exitNodeAdvertised(ctx)
		if err != nil {
			return nil, fmt.Errorf(localize(ctx, msgDisableUnverified), err)
		}
		if advertised {
			return nil, errors.New(localize(ctx, msgStillAdvertising))
		}
		journal, err := s.readForwardingJournal(ctx)
		if err != nil {
			return []string{fmt.Sprintf(localize(ctx, msgReadJournalFailed), err)}, nil
		}
		return s.releaseForwarding(ctx, &journal), nil
	}
	before, err := s.readStatus(ctx)
	if err != nil {
		return nil, err
	}
	if !before.ExitNodeStateKnown {
		return nil, errors.New(localize(ctx, msgExitPreferencesUnverified))
	}
	journal, err := s.readForwardingJournal(ctx)
	if err != nil {
		return nil, err
	}
	if !before.LoggedIn {
		return nil, errors.New(localize(ctx, msgExitSignInRequired))
	}
	previousJournal := journal
	previousV4, err := readForwarding(ctx, s.config.IPv4ForwardPath)
	if err != nil {
		return nil, fmt.Errorf(localize(ctx, msgReadForwardingFailed), "IPv4", err)
	}
	previousV6, ipv6Err := readForwarding(ctx, s.config.IPv6ForwardPath)
	if ipv6Err != nil && !os.IsNotExist(ipv6Err) {
		return nil, fmt.Errorf(localize(ctx, msgReadForwardingFailed), "IPv6", ipv6Err)
	}
	changedAdvertisement := false
	started := false
	rollback := func(cause error) ([]string, error) {
		// Request cancellation must not prevent best-effort rollback.
		rollbackCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 8*time.Second)
		defer cancel()
		var failures []string
		if changedAdvertisement {
			result, err := s.runner.Run(rollbackCtx, "set", fmt.Sprintf("--advertise-exit-node=%t", before.ExitNodeAdvertised))
			if err != nil {
				failures = append(failures, commandMessage(ctx, result, err))
			} else if advertised, err := s.exitNodeAdvertised(rollbackCtx); err != nil || advertised != before.ExitNodeAdvertised {
				failures = append(failures, localize(ctx, msgAdvertisementNotRestored))
			}
		}
		if started && !before.Connected {
			result, err := s.runner.Run(rollbackCtx, "down", "--accept-risk=lose-ssh")
			if err != nil {
				failures = append(failures, commandMessage(ctx, result, err))
			}
		}
		// Restore only settings touched during this attempt. Leave old ownership
		// intact so an earlier successful enable can still be disabled later.
		if len(failures) == 0 {
			for _, item := range []struct{ path, previous string }{
				{s.config.IPv4ForwardPath, previousV4}, {s.config.IPv6ForwardPath, previousV6},
			} {
				if item.previous != "0" {
					continue
				}
				current, err := readForwarding(ctx, item.path)
				if err != nil {
					failures = append(failures, err.Error())
					continue
				}
				if current == item.previous {
					continue
				}
				if err := writeForwarding(ctx, item.path, item.previous); err != nil {
					failures = append(failures, err.Error())
				}
			}
		}
		if len(failures) == 0 {
			if err := s.saveForwardingJournal(previousJournal); err != nil {
				failures = append(failures, err.Error())
			}
		}
		if len(failures) > 0 {
			return nil, &exitNodeRollbackError{
				error: fmt.Errorf(localize(ctx, msgRollbackIncomplete), cause, strings.Join(failures, " / ")),
				state: "incomplete",
			}
		}
		return nil, &exitNodeRollbackError{
			error: fmt.Errorf(localize(ctx, msgRollbackComplete), cause),
			state: "complete",
		}
	}
	warnings, err := s.prepareForwarding(ctx, &journal)
	if err != nil {
		return rollback(err)
	}
	for _, setting := range []string{"netfilter-mode", "snat-subnet-routes"} {
		pref, err := s.runner.Run(ctx, "get", setting)
		if err != nil {
			continue
		}
		value := strings.TrimSpace(string(pref.Stdout))
		if setting == "netfilter-mode" && value != "on" {
			warnings = append(warnings, fmt.Sprintf(localize(ctx, msgFirewallMode), value))
		}
		if setting == "snat-subnet-routes" && value == "false" {
			warnings = append(warnings, localize(ctx, msgSnatDisabled))
		}
	}
	changedAdvertisement = true // The CLI may change preferences before returning an error.
	result, err := s.runner.Run(ctx, "set", "--advertise-exit-node=true")
	if err != nil {
		return rollback(errors.New(commandMessage(ctx, result, err)))
	}
	if warning := strings.TrimSpace(string(result.Stderr)); warning != "" {
		warnings = append(warnings, warning)
	}
	// A true bare up preserves every configured preference. Even --timeout
	// makes up enforce its complete-settings rule; bound it with the context.
	upCtx, cancel := context.WithTimeout(ctx, 10*time.Second)
	started = true
	result, err = s.runner.Run(upCtx, "up")
	cancel()
	if err != nil {
		return rollback(fmt.Errorf(localize(ctx, msgLocalConnectFailed), commandMessage(ctx, result, err)))
	}
	after, err := s.readStatus(ctx)
	if err != nil {
		return rollback(fmt.Errorf(localize(ctx, msgEnableUnverified), err))
	}
	if !after.ExitNodeEnabled {
		return rollback(errors.New(localize(ctx, msgExitNotEnabled)))
	}
	if after.ExitNodeApproval != "approved" {
		warnings = append(warnings, localize(ctx, msgConfirmExitApproval))
	}
	return warnings, nil
}

// RestoreExitNodeForwarding is called by the fnOS lifecycle after the daemon's
// socket appears. Persistent Tailscale preferences remain authoritative.
func (s *Server) RestoreExitNodeForwarding(ctx context.Context) error {
	unlock, err := s.lockNetworkMutation(ctx)
	if err != nil {
		return err
	}
	defer unlock()
	advertised, err := s.exitNodeAdvertised(ctx)
	if err != nil {
		return err
	}
	journal, err := s.readForwardingJournal(ctx)
	if err != nil {
		return err
	}
	if !advertised {
		s.releaseForwarding(ctx, &journal)
		return nil
	}
	_, err = s.prepareForwarding(ctx, &journal)
	return err
}
