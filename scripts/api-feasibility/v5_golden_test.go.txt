package sign

// This test is copied into a pinned openhongguo module in CI so that it can
// call the real Go protocol builder and sign package's internal encodeQuery.
// Synthetic device only. No signing or upstream network requests.
import (
 "encoding/json"
 "os"
 "strconv"
 "testing"

 "github.com/beilunyang/openhongguo/internal/protocol"
 "github.com/beilunyang/openhongguo/sdk/model"
)
func TestV5CanonicalGolden(t *testing.T) {
 const millis int64=1760000000123
 const keyword="全球死考"
 id:=protocol.SearchIdentity{
  DeviceID:"1234567890123456",
  InstallID:"9876543210123456",
  CDID:"12345678-1234-4123-8123-123456789012",
  OpenUDID:"0011223344556677",
  Device:model.DefaultDevice,
 }
 pairs:=protocol.SignedSearchPairs(id,keyword,20)
 canonical:=append([][2]string{},pairs...)
 canonical=append(canonical,[2]string{"ts",strconv.FormatInt(millis/1000,10)},[2]string{"_rticket",strconv.FormatInt(millis,10)})
 output:=struct {
  Profile map[string]any `json:"profile"`
  Keyword string `json:"keyword"`
  Timestamp int64 `json:"timestamp"`
  GoPairs [][2]string `json:"goPairs"`
  GoCanonicalQuery string `json:"goCanonicalQuery"`
 }{
  Profile:map[string]any{"deviceId":id.DeviceID,"installId":id.InstallID,"cdid":id.CDID,"openudid":id.OpenUDID},
  Keyword:keyword,Timestamp:millis,GoPairs:pairs,GoCanonicalQuery:encodeQuery(canonical),
 }
 raw,err:=json.Marshal(output)
 if err!=nil {t.Fatal(err)}
 dest:=os.Getenv("V5_FIXTURE_OUT")
 if dest=="" {t.Fatal("V5_FIXTURE_OUT not set")}
 if err:=os.WriteFile(dest,raw,0600);err!=nil {t.Fatal(err)}
}
