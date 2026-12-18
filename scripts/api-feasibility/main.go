// A single, bounded, research-only connectivity check against an unofficial SDK.
// No video, playback, DRM, bulk collection, retries, or device rotation.
package main

import (
 "context"
 "fmt"
 "os"
 "time"

 "github.com/beilunyang/openhongguo/adapters"
 "github.com/beilunyang/openhongguo/sdk"
)

func main() {
 ctx,cancel:=context.WithTimeout(context.Background(),35*time.Second)
 defer cancel()
 client,err:=adapters.NewClient("anonymous.json",sdk.Options{
  RetryAttempts:1,
  DeviceResets:sdk.Int(0),
 })
 if err!=nil {
  fmt.Printf("PROBE_RESULT initialization_failed %T\n",err)
  os.Exit(1)
 }
 page,err:=client.Search(ctx,"全球死考",sdk.SearchOptions{})
 if err!=nil {
  fmt.Printf("PROBE_RESULT api_search_failed %T: %s\n",err,err.Error())
  os.Exit(1)
 }
 if page==nil || len(page.Items)==0 {
  fmt.Println("PROBE_RESULT api_connected_no_results")
  os.Exit(2)
 }
 fmt.Printf("PROBE_RESULT api_search_success item_count=%d\n",len(page.Items))
 // Do not expose device identity or content URLs in CI logs.
 for i,item:=range page.Items{
  if i>=3{break}
  fmt.Printf("sample_%d id=%v title=%v\n",i+1,item.ID,item.Title)
 }
}
