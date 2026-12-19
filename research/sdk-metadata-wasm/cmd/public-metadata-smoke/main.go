// This isolated diagnostic requests only publicly listed catalog metadata.
// It also checks only the first, web-unlocked episode's playback metadata.
// Only URL shape is checked on a clear response; URL values, keys, licenses and media bytes are never logged.
package main

import (
 "context"
 "errors"
 "fmt"
 "net/url"
 "os"
 "path/filepath"
 "time"

 "github.com/beilunyang/openhongguo/adapters"
 "github.com/beilunyang/openhongguo/sdk"
)

func main(){
 dir,err:=os.MkdirTemp("","public-metadata-smoke-")
 if err!=nil {fmt.Println("PUBLIC_METADATA=SETUP_ERROR");os.Exit(1)}
 defer os.RemoveAll(dir)
 client,err:=adapters.NewClient(filepath.Join(dir,"profile.json"),sdk.Options{
  RetryAttempts:1,
  DeviceResets:sdk.Int(0),
 })
 if err!=nil {fmt.Println("PUBLIC_METADATA=CLIENT_ERROR");return}
 ctx,cancel:=context.WithTimeout(context.Background(),40*time.Second)
 defer cancel()
 page,err:=client.ListEpisodes(ctx,"7697622096326708286",sdk.EpisodeOptions{})
 if err!=nil{
  // Report only the result category; don't log private request details.
  switch {
  case errors.Is(err,sdk.ErrAuthenticationRequired):fmt.Println("PUBLIC_METADATA=AUTHENTICATION_REQUIRED")
  case errors.Is(err,sdk.ErrAnonymousLimited):fmt.Println("PUBLIC_METADATA=ANONYMOUS_LIMITED")
  case errors.Is(err,sdk.ErrChallengeRequired):fmt.Println("PUBLIC_METADATA=CHALLENGE_REQUIRED")
  case errors.Is(err,sdk.ErrDeviceRejected):fmt.Println("PUBLIC_METADATA=DEVICE_REJECTED")
  case errors.Is(err,sdk.ErrRateLimited):fmt.Println("PUBLIC_METADATA=RATE_LIMITED")
  case errors.Is(err,context.DeadlineExceeded):fmt.Println("PUBLIC_METADATA=TIMEOUT")
  default:fmt.Println("PUBLIC_METADATA=UPSTREAM_ERROR")
  }
  return
 }
 playable:=0
 for _,ep:=range page.Items {if ep.Playable {playable++}}
 fmt.Printf("PUBLIC_EPISODES=PASS count=%d sdk_playable_flag=%d\n",len(page.Items),playable)
 for _,ep:=range page.Items {
  switch ep.Number {case 1,5,6,51,100:fmt.Printf("episode=%d listed_playable=%t\n",ep.Number,ep.Playable)}
 }
 // Episode 1 is the only playback model checked, because it is known to be
 // available on the official public web player.
 for _,ep:=range page.Items {
  if ep.Number!=1 || !ep.Playable {continue}
  pb,err:=client.ResolvePlayback(ctx,ep.ID,sdk.PlaybackOptions{})
  if errors.Is(err,sdk.ErrDRMProtected) || (pb!=nil&&pb.Protected) {
   fmt.Println("PUBLIC_EPISODE_1=PROTECTED")
   return
  }
  if err!=nil || pb==nil {
   switch {
   case errors.Is(err,sdk.ErrAnonymousLimited):fmt.Println("PUBLIC_EPISODE_1=ANONYMOUS_LIMITED")
   case errors.Is(err,sdk.ErrAuthenticationRequired):fmt.Println("PUBLIC_EPISODE_1=AUTHENTICATION_REQUIRED")
   case errors.Is(err,sdk.ErrChallengeRequired):fmt.Println("PUBLIC_EPISODE_1=CHALLENGE_REQUIRED")
   case errors.Is(err,sdk.ErrDeviceRejected):fmt.Println("PUBLIC_EPISODE_1=DEVICE_REJECTED")
   case errors.Is(err,sdk.ErrRateLimited):fmt.Println("PUBLIC_EPISODE_1=RATE_LIMITED")
   case errors.Is(err,context.DeadlineExceeded):fmt.Println("PUBLIC_EPISODE_1=TIMEOUT")
   case err==nil:fmt.Println("PUBLIC_EPISODE_1=EMPTY_MODEL")
   default:fmt.Println("PUBLIC_EPISODE_1=UPSTREAM_ERROR")
   }
   return
  }
  for _,stream:=range pb.Streams {if stream.Protected {fmt.Println("PUBLIC_EPISODE_1=PROTECTED");return}}
  fmt.Printf("PUBLIC_EPISODE_1=CLEAR streams=%d\n",len(pb.Streams))
  for _,stream:=range pb.Streams {
   u,parseErr:=url.Parse(stream.URL)
   // Only validate the response shape; never log the URL, token, or request material.
   usable:=parseErr==nil&&u!=nil&&u.Scheme=="https"&&u.Host!=""&&u.User==nil
   queryFree:=usable&&u.RawQuery==""&&u.Fragment==""
   fmt.Printf("codec=%q dimensions=%dx%d https_url_present=%t query_free=%t\n",stream.Codec,stream.Width,stream.Height,usable,queryFree)
  }
  return
 }
 fmt.Println("PUBLIC_EPISODE_1=NOT_LISTED")
}
