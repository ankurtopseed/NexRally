import { describe, expect, it } from "@jest/globals";
import { mapGalleryAlbums, mapPhotos } from "../lib/backend";
import { galleryIndex, gallerySelection, isDrivePreview } from "../lib/gallery";

const raw = [
  {event_id:9,event_name:"TTCL 9",season:"2026",photos:[{id:1,url:"/uploads/9.jpg",media_type:"image"},{id:2,url:"https://drive.google.com/file/d/example/preview",media_type:"video"}]},
  {event_id:8,event_name:"TTCL 8",photos:[{id:3,url:"/uploads/8.jpg",media_type:"image"}]},
  {event_id:7,event_name:"Empty album",photos:[]},
];
const origin="https://api.ttcl.co.in";

describe("native tournament gallery",()=>{
  it("preserves album identity, images and videos while homepage stays photo-only",()=>{
    const albums=mapGalleryAlbums(raw,origin);
    expect(albums.map(album=>album.key)).toEqual(["event:9","event:8"]);
    expect(albums[0].items.map(item=>item.kind)).toEqual(["image","video"]);
    expect(albums[0].items[0].url).toBe(`${origin}/uploads/9.jpg`);
    expect(mapPhotos(raw,origin).map(item=>item.id)).toEqual([1,3]);
  });
  it("filters by album and media type, including empty results",()=>{
    const albums=mapGalleryAlbums(raw,origin);
    expect(gallerySelection(albums,null,"all").map(item=>item.id)).toEqual([1,2,3]);
    expect(gallerySelection(albums,"event:9","video").map(item=>item.id)).toEqual([2]);
    expect(gallerySelection(albums,"event:8","video")).toEqual([]);
    expect(gallerySelection(albums,"event:9","image").map(item=>item.id)).toEqual([1]);
  });
  it("clamps previous and next to the selected media boundaries",()=>{
    expect(galleryIndex(3,-1)).toBe(0);expect(galleryIndex(3,3)).toBe(2);expect(galleryIndex(3,1)).toBe(1);expect(galleryIndex(0,9)).toBe(0);
  });
  it("distinguishes genuine Drive preview URLs from direct video files",()=>{
    expect(isDrivePreview("https://drive.google.com/file/d/abc-123/preview")).toBe(true);
    expect(isDrivePreview("https://images.ttcl.co.in/video.mp4")).toBe(false);
    expect(isDrivePreview("https://drive.google.com.example.org/file/d/abc/preview")).toBe(false);
    expect(isDrivePreview("not-a-url")).toBe(false);
  });
});
