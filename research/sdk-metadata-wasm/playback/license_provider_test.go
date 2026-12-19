package playback

import (
 "context"
 "errors"
 "testing"
)

type fakeProvider struct {
 calls int
 model PlaybackModel
 challenge string
 response *LicenseResponse
 err error
}
func (p *fakeProvider) AcquireLicense(_ context.Context, model PlaybackModel, challenge []byte) (*LicenseResponse,error) {
 p.calls++
 p.model=model
 p.challenge=string(challenge)
 return p.response,p.err
}

func TestRoute(t *testing.T){
 for _,v:=range []struct{status ProtectionStatus;authorized bool;route Route;err error}{
  {Clear,true,RouteNative,nil},
  {Protected,true,RouteBrowserDRM,ErrLicenseRequired},
  {Unknown,true,RouteUnavailable,ErrPlaybackUnavailable},
  {Protected,false,RouteUnavailable,ErrPlaybackUnavailable},
 } {
  route,err:=RoutePlayback(PlaybackModel{Protection:v.status,Authorized:v.authorized})
  if route!=v.route || !errors.Is(err,v.err) {t.Fatalf("route %q err %v",route,err)}
 }
}
func TestProviderPlaceholderAndGuards(t *testing.T){
 ctx:=context.Background()
 model:=PlaybackModel{EpisodeID:"fixture",KeySystem:"fixture-drm",Protection:Protected,Authorized:true}
 challenge:=[]byte("synthetic challenge")
 if _,err:=RequestLicense(ctx,nil,model,challenge);!errors.Is(err,ErrLicenseProviderNotConfigured){t.Fatal(err)}
 p:=&fakeProvider{response:&LicenseResponse{License:[]byte("opaque synthetic response")}}
 for _,v:=range []struct{status ProtectionStatus;authorized bool;challenge []byte;want error}{
  {Clear,true,challenge,ErrPlaybackUnavailable},
  {Protected,false,challenge,ErrPlaybackUnavailable},
  {Unknown,true,challenge,ErrPlaybackUnavailable},
  {Protected,true,nil,ErrInvalidLicenseRequest},
 }{
  m:=model
  m.Protection=v.status
  m.Authorized=v.authorized
  if _,err:=RequestLicense(ctx,p,m,v.challenge);!errors.Is(err,v.want){t.Fatalf("expected %v, got %v",v.want,err)}
 }
 if p.calls!=0 {t.Fatalf("unexpected provider calls: %d",p.calls)}
 res,err:=RequestLicense(ctx,p,model,challenge)
 if err!=nil || res==nil || string(res.License)!="opaque synthetic response" || p.calls!=1 {t.Fatalf("response=%v err=%v calls=%d",res,err,p.calls)}
 if p.model!=model || p.challenge!=string(challenge){t.Fatal("model and challenge must be passed to provider")}
 p.response=nil
 if _,err:=RequestLicense(ctx,p,model,challenge);!errors.Is(err,ErrLicenseRequired){t.Fatal(err)}
 p.err=ErrLicenseProviderNotConfigured
 if _,err:=RequestLicense(ctx,p,model,challenge);!errors.Is(err,p.err){t.Fatal(err)}
}
