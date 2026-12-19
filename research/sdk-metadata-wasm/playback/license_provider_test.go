package playback

import (
 "context"
 "errors"
 "testing"
)

type fakeProvider struct { calls int; response *LicenseResponse; err error }
func (p *fakeProvider) AcquireLicense(_ context.Context, _ LicenseRequest) (*LicenseResponse,error) {
 p.calls++; return p.response,p.err
}

func TestRoute(t *testing.T){
 for _,v:=range []struct{status ProtectionStatus;authorized bool;route Route;err error}{
  {Clear,true,RouteNative,nil},
  {Protected,true,RouteBrowserDRM,ErrLicenseRequired},
  {Unknown,true,RouteUnavailable,ErrPlaybackUnavailable},
  {Protected,false,RouteUnavailable,ErrPlaybackUnavailable},
 } {
  route,err:=RoutePlayback(v.status,v.authorized)
  if route!=v.route || !errors.Is(err,v.err) {t.Fatalf("route %q err %v",route,err)}
 }
}
func TestProviderPlaceholderAndGuards(t *testing.T){
 ctx:=context.Background(); req:=LicenseRequest{EpisodeID:"fixture",KeySystem:"fixture-drm",Challenge:[]byte("synthetic challenge")}
 if _,err:=RequestLicense(ctx,nil,Protected,true,req);!errors.Is(err,ErrLicenseProviderNotConfigured){t.Fatal(err)}
 p:=&fakeProvider{response:&LicenseResponse{License:[]byte("opaque synthetic response")}}
 for _,v:=range []struct{status ProtectionStatus;authorized bool;req LicenseRequest;want error}{
  {Clear,true,req,ErrPlaybackUnavailable},
  {Protected,false,req,ErrPlaybackUnavailable},
  {Unknown,true,req,ErrPlaybackUnavailable},
  {Protected,true,LicenseRequest{EpisodeID:"fixture"},ErrInvalidLicenseRequest},
 }{
  if _,err:=RequestLicense(ctx,p,v.status,v.authorized,v.req);!errors.Is(err,v.want){t.Fatalf("expected %v, got %v",v.want,err)}
 }
 if p.calls!=0 {t.Fatalf("unexpected provider calls: %d",p.calls)}
 res,err:=RequestLicense(ctx,p,Protected,true,req)
 if err!=nil || res==nil || string(res.License)!="opaque synthetic response" || p.calls!=1 {t.Fatalf("response=%v err=%v calls=%d",res,err,p.calls)}
 p.response=nil
 if _,err:=RequestLicense(ctx,p,Protected,true,req);!errors.Is(err,ErrLicenseRequired){t.Fatal(err)}
 p.err=ErrLicenseProviderNotConfigured
 if _,err:=RequestLicense(ctx,p,Protected,true,req);!errors.Is(err,p.err){t.Fatal(err)}
}
