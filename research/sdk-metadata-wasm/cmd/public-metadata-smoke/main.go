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
 page,err:=client.Search(ctx,"荣耀归来，这个保镖不好惹",sdk.SearchOptions{})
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
 fmt.Printf("PUBLIC_METADATA=PASS count=%d\n",len(page.Items))
 for i,item:=range page.Items {
  if i>=3 {break}
  fmt.Printf("title=%q episodes=%d\n",item.Title,item.EpisodeCount)
 }
}
