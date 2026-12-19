// This isolated diagnostic requests only publicly listed catalog metadata.
// It makes no playback, license, content-key or media-download requests.
package main

import (
 "context"
 "errors"
 "fmt"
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
}
