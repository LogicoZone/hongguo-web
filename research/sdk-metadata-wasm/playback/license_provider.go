// Package playback defines the boundary for provider-authorized browser DRM.
// It intentionally does not expose or derive raw content keys.
package playback

import (
 "context"
 "errors"
 "strings"
)

type ProtectionStatus string
const (
 Clear ProtectionStatus = "clear"
 Protected ProtectionStatus = "protected"
 Unknown ProtectionStatus = "unknown"
)

type Route string
const (
 RouteNative Route = "native"
 RouteBrowserDRM Route = "browser-drm"
 RouteUnavailable Route = "unavailable"
)

var (
 ErrLicenseRequired = errors.New("authorized DRM license required")
 ErrLicenseProviderNotConfigured = errors.New("license provider not configured")
 ErrPlaybackUnavailable = errors.New("playback unavailable")
 ErrInvalidLicenseRequest = errors.New("invalid license request")
)

// PlaybackModel is the normalized metadata from an authorized resolver.
// Authorized must be established by the approved provider, not inferred from
// the presence of a media URL or supplied by an untrusted browser.
type PlaybackModel struct {
 EpisodeID string
 KeySystem string
 Protection ProtectionStatus
 Authorized bool
}

// RoutePlayback classifies an already authorized playback model.
// Unknown protection and denied entitlement fail closed.
func RoutePlayback(model PlaybackModel) (Route, error) {
 if !model.Authorized { return RouteUnavailable, ErrPlaybackUnavailable }
 switch model.Protection {
 case Clear: return RouteNative, nil
 case Protected: return RouteBrowserDRM, ErrLicenseRequired
 default: return RouteUnavailable, ErrPlaybackUnavailable
 }
}

type LicenseResponse struct {
 License []byte // Opaque provider-issued DRM license, not a raw AES key.
 ExpiresAt int64 // Optional advisory Unix timestamp, zero if unavailable.
}

type LicenseProvider interface {
 AcquireLicense(context.Context, PlaybackModel, []byte) (*LicenseResponse, error)
}

// UnconfiguredProvider is the default placeholder. Replace it with an
// approved license-service adapter when one is provided.
type UnconfiguredProvider struct{}
func (UnconfiguredProvider) AcquireLicense(context.Context, PlaybackModel, []byte) (*LicenseResponse,error) {
 return nil, ErrLicenseProviderNotConfigured
}

// RequestLicense is called only after browser DRM produces its challenge and
// an authorized playback model has been resolved. It never falls back to
// unprotected media when license acquisition fails.
func RequestLicense(ctx context.Context, provider LicenseProvider, model PlaybackModel, challenge []byte) (*LicenseResponse,error) {
 route,err:=RoutePlayback(model)
 if route!=RouteBrowserDRM || !errors.Is(err,ErrLicenseRequired) {return nil,ErrPlaybackUnavailable}
 if strings.TrimSpace(model.EpisodeID)=="" || strings.TrimSpace(model.KeySystem)=="" || len(challenge)==0 || len(challenge)>1<<20 {return nil,ErrInvalidLicenseRequest}
 if provider==nil {provider=UnconfiguredProvider{}}
 if err:=ctx.Err();err!=nil {return nil,err}
 result,err:=provider.AcquireLicense(ctx,model,challenge)
 if err!=nil {return nil,err}
 if result==nil || len(result.License)==0 {return nil,ErrLicenseRequired}
 return result,nil
}
