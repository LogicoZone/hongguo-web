//go:build js && wasm

// Metadata-only research bridge. It deliberately does not import the SDK client,
// mobile transport, authentication, signing, playback resolver or key routines.
package main

import (
 "encoding/json"
 "regexp"
 "strings"
 "syscall/js"

 "github.com/beilunyang/openhongguo/sdk/model"
)

var validID = regexp.MustCompile(`^[0-9]{1,30}$`)

type catalogItem struct {
 ID string `json:"id"`
 Title string `json:"title"`
 Description string `json:"description,omitempty"`
 Genre string `json:"genre,omitempty"`
 EpisodeCount int `json:"episodeCount"`
 PlaybackAvailable bool `json:"playbackAvailable"`
}
type result struct {
 Items []catalogItem `json:"items,omitempty"`
 Error string `json:"error,omitempty"`
}
func normalize(raw string) result {
 if len(raw)>1<<20 {return result{Error:"Input exceeds limit"}}
 var input struct { Items []model.SeriesSummary `json:"items"` }
 if err:=json.Unmarshal([]byte(raw), &input); err!=nil || input.Items==nil {
  return result{Error:"Invalid metadata JSON"}
 }
 out:=result{Items:make([]catalogItem,0)}
 for _,item:=range input.Items {
  if len(out.Items)>=100 {break}
  if !validID.MatchString(item.ID) || strings.TrimSpace(item.Title)=="" || item.EpisodeCount<0 {continue}
  out.Items=append(out.Items,catalogItem{
   ID:item.ID,Title:item.Title,Description:item.Description,Genre:item.Category,EpisodeCount:item.EpisodeCount,
   PlaybackAvailable:false,
  })
 }
 return out
}

func main(){
 bridge:=js.FuncOf(func(_ js.Value,args []js.Value) any {
  if len(args)!=1 || args[0].Type()!=js.TypeString {return `{"error":"Expected metadata JSON text"}`}
  encoded,err:=json.Marshal(normalize(args[0].String()))
  if err!=nil{return `{"error":"Could not encode metadata"}`}
  return string(encoded)
 })
 js.Global().Set("hongguoNormalizeCatalog",bridge)
 select{}
}
