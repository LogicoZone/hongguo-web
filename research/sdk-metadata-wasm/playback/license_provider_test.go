package playback

import (
 "context"
 "errors"
 "testing"

 upstream "github.com/beilunyang/openhongguo/sdk/model"
)

type fakeProvider struct {
 calls int
 model *upstream.Playback
 keySystem, challenge string
 response *LicenseResponse
 err error
}
func (p *fakeProvider) AcquireLicense(_ context.Context, pb *upstream.Playback,keySystem string, challenge []byte) (*LicenseResponse,error) {
 p.calls++
 p.model=pb
 p.keySystem=keySystem
 p.challenge=string(challenge)
 return p.response,p.err
}
func fixture(protected bool) *upstream.Playback {
 return &upstream.Playback{EpisodeID:"fixture",Protected:protected,Streams:[]upstream.Stream{{Protected:protected}}}
}

func TestRoute(t *testing.T){
 streamProtected:=fixture(false)
 streamProtected.Streams[0].Protected=true
 for _,v:=range []struct{pb *upstream.Playback;authorized bool;route Route;err error}{
  {fixture(false),true,RouteNative,nil},
  {fixture(true),true,RouteBrowserDRM,ErrLicenseRequired},
  {streamProtected,true,RouteBrowserDRM,ErrLicenseRequired},
  {nil,true,RouteUnavailable,ErrPlaybackUnavailable},
  {&upstream.Playback{EpisodeID:"fixture"},true,RouteUnavailable,ErrPlaybackUnavailable},
  {fixture(true),false,RouteUnavailable,ErrPlaybackUnavailable},
 } {
  route,err:=RoutePlayback(v.pb,v.authorized)
  if route!=v.route || !errors.Is(err,v.err) {t.Fatalf("route %q err %v",route,err)}
 }
}
func TestProviderPlaceholderAndGuards(t *testing.T){
 ctx:=context.Background(); pb:=fixture(true)
 pb.VideoID="synthetic-video"
 pb.KeyMaterial="synthetic-private-material"
 pb.AudioURL="https://fixture.invalid/private-audio"
 pb.Streams[0].URL="https://fixture.invalid/private-video"
 pb.Streams[0].BackupURL="https://fixture.invalid/private-backup"
 pb.Streams[0].Codec="h264"
 const keySystem="fixture-drm"
 challenge:=[]byte("synthetic challenge")
 if _,err:=RequestLicense(ctx,nil,pb,true,keySystem,challenge);!errors.Is(err,ErrLicenseProviderNotConfigured){t.Fatal(err)}
 p:=&fakeProvider{response:&LicenseResponse{License:[]byte("opaque synthetic response")}}
 for _,v:=range []struct{pb *upstream.Playback;authorized bool;challenge []byte;want error}{
  {fixture(false),true,challenge,ErrPlaybackUnavailable},
  {pb,false,challenge,ErrPlaybackUnavailable},
  {nil,true,challenge,ErrPlaybackUnavailable},
  {pb,true,nil,ErrInvalidLicenseRequest},
 }{
  if _,err:=RequestLicense(ctx,p,v.pb,v.authorized,keySystem,v.challenge);!errors.Is(err,v.want){t.Fatalf("expected %v, got %v",v.want,err)}
 }
 if p.calls!=0 {t.Fatalf("unexpected provider calls: %d",p.calls)}
 res,err:=RequestLicense(ctx,p,pb,true,keySystem,challenge)
 if err!=nil || res==nil || string(res.License)!="opaque synthetic response" || p.calls!=1 {t.Fatalf("response=%v err=%v calls=%d",res,err,p.calls)}
 if p.model==nil || p.model==pb || p.model.EpisodeID!=pb.EpisodeID || p.model.VideoID!=pb.VideoID || p.keySystem!=keySystem || p.challenge!=string(challenge){t.Fatal("incorrect public license request")}
 if p.model.KeyMaterial!="" || p.model.AudioURL!="" || len(p.model.Streams)!=1 || p.model.Streams[0].URL!="" || p.model.Streams[0].BackupURL!="" || p.model.Streams[0].Codec!="h264" {t.Fatal("unexpected private fields or missing metadata")}
 p.model.Streams[0].Codec="changed"
 if pb.Streams[0].Codec!="h264" || pb.KeyMaterial=="" || pb.Streams[0].URL=="" {t.Fatal("original model was modified")}
 p.response=nil
 if _,err:=RequestLicense(ctx,p,pb,true,keySystem,challenge);!errors.Is(err,ErrLicenseRequired){t.Fatal(err)}
 p.err=ErrLicenseProviderNotConfigured
 if _,err:=RequestLicense(ctx,p,pb,true,keySystem,challenge);!errors.Is(err,p.err){t.Fatal(err)}
}
