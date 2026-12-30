package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"golang.org/x/sync/errgroup"

	"patry-hackathon/backend/internal/features/inspection"
	"patry-hackathon/backend/internal/features/live"
	"patry-hackathon/backend/internal/features/status"
)

func main() {
	ctx_fromSignal_server, stop_fromSignal_server := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	address_fromEnv_server := os.Getenv("API_ADDR")
	if address_fromEnv_server == "" {
		address_fromEnv_server = "127.0.0.1:8080"
	}

	router_forApi_server := http.NewServeMux()
	directory_fromEnv_server := os.Getenv("DATA_DIR")
	status.RegisterRoutes(router_forApi_server, directory_fromEnv_server)
	inspection.RegisterRoutes(router_forApi_server, directory_fromEnv_server)
	live.RegisterRoutes(router_forApi_server, live.Config{
		StreamPort_fromEnv_feature:  os.Getenv("PATRY_STREAM_PORT"),
		NotesPort_fromEnv_feature:   os.Getenv("PATRY_NOTES_PORT"),
		WorkerToken_fromEnv_feature: os.Getenv("PATRY_WORKER_TOKEN"),
		PairingCode_fromEnv_feature: os.Getenv("PATRY_LIVE_CODE"),
	})

	serveErr_fromApi_server := serveAPI(ctx_fromSignal_server, address_fromEnv_server, allowLocalApp(router_forApi_server))
	stop_fromSignal_server()
	if serveErr_fromApi_server != nil {
		slog.Error("API stopped", "error", serveErr_fromApi_server)
		os.Exit(1)
	}
}

func serveAPI(ctx_fromSignal_server context.Context, address_fromConfig_server string, router_fromInjection_server http.Handler) error {
	api_fromConfig_server := &http.Server{
		Addr:              address_fromConfig_server,
		Handler:           router_fromInjection_server,
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       2 * time.Minute,
		WriteTimeout:      2 * time.Minute,
		IdleTimeout:       60 * time.Second,
	}

	group_fromContext_server, ctx_fromGroup_server := errgroup.WithContext(ctx_fromSignal_server)
	group_fromContext_server.Go(func() error {
		slog.InfoContext(ctx_fromGroup_server, "starting API", "addr", address_fromConfig_server)
		certificate_fromEnv_server := os.Getenv("PATRY_TLS_CERT")
		key_fromEnv_server := os.Getenv("PATRY_TLS_KEY")
		var serveErr_fromListener_server error
		if certificate_fromEnv_server != "" || key_fromEnv_server != "" {
			if certificate_fromEnv_server == "" || key_fromEnv_server == "" {
				return errors.New("configure both PATRY_TLS_CERT and PATRY_TLS_KEY")
			}
			serveErr_fromListener_server = api_fromConfig_server.ListenAndServeTLS(certificate_fromEnv_server, key_fromEnv_server)
		} else {
			serveErr_fromListener_server = api_fromConfig_server.ListenAndServe()
		}
		if errors.Is(serveErr_fromListener_server, http.ErrServerClosed) {
			return nil
		}
		return serveErr_fromListener_server
	})
	group_fromContext_server.Go(func() error {
		<-ctx_fromGroup_server.Done()
		ctx_forShutdown_server, cancel_fromTimeout_server := context.WithTimeout(context.WithoutCancel(ctx_fromGroup_server), 5*time.Second)
		defer cancel_fromTimeout_server()
		return api_fromConfig_server.Shutdown(ctx_forShutdown_server)
	})
	return group_fromContext_server.Wait()
}
