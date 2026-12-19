// Package playback defines the boundary for provider-authorized browser DRM.
// It intentionally does not expose or derive raw content keys.
package playback

import (
 "context"
 "errors"
 "strings"

 upstream "github.com/beilunyang/openhongguo/sdk/model"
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

// RoutePlayback reads the upstream SDK model directly. Authorization is an
// independent decision from the approved provider, never inferred from the
// model. Missing metadata fails closed.
func RoutePlayback(pb *upstream.Playback, authorized bool) (Route, error) {
 if !authorized || pb==nil || strings.TrimSpace(pb.EpisodeID)=="" || len(pb.Streams)==0 {return RouteUnavailable,ErrPlaybackUnavailable}
 if pb.Protected {return RouteBrowserDRM,ErrLicenseRequired}
 for _,stream:=range pb.Streams {
  if stream.Protected {return RouteBrowserDRM,ErrLicenseRequired}
 }
 return RouteNative,nil
}

type LicenseResponse struct {
 License []byte // Opaque provider-issued DRM license, not a raw AES key.
 ExpiresAt int64
}

type LicenseProvider interface {
 AcquireLicense(ctx context.Context, episodeID string, keySystem string, challenge []byte) (*LicenseResponse,error)
}

type UnconfiguredProvider struct{}
func (UnconfiguredProvider) AcquireLicense(context.Context,string,string,[]byte) (*LicenseResponse,error) {
 return nil,ErrLicenseProviderNotConfigured
}

// RequestLicense consumes the original upstream playback model and authorized
// browser challenge. Only the public episode identifier is passed to the
// license service; private model protection material is never forwarded.
func RequestLicense(ctx context.Context, provider LicenseProvider, pb *upstream.Playback, authorized bool, keySystem string, challenge []byte) (*LicenseResponse,error) {
 route,err:=RoutePlayback(pb,authorized)
 if route!=RouteBrowserDRM || !errors.Is(err,ErrLicenseRequired) {return nil,ErrPlaybackUnavailable}
 if strings.TrimSpace(keySystem)=="" || len(challenge)==0 || len(challenge)>1<<20 {return nil,ErrInvalidLicenseRequest}
 if provider==nil {provider=UnconfiguredProvider{}}
 if err:=ctx.Err();err!=nil {return nil,err}
 result,err:=provider.AcquireLicense(ctx,pb.EpisodeID,keySystem,challenge)
 if err!=nil {return nil,err}
 if result==nil || len(result.License)==0 {return nil,ErrLicenseRequired}
 return result,nil
}
