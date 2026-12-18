// Frontend API contract mapping. No alternate host, credentials or signatures in the browser.
// The JSON provider is only the experimental Worker /api/json/* facade.
// Production config remains on the existing demo provider until authorized data access exists.
export function providerPath(path,provider='demo'){
 if(typeof path!=='string'||!path.startsWith('/api/'))throw new TypeError('Invalid API route');
 if(provider==='demo')return path;
 if(provider!=='json')throw new TypeError('Unknown API provider');
 const url=new URL(path,'https://frontend.invalid');
 const pathname=url.pathname;
 const supported=pathname==='/api/dramas'||pathname==='/api/search'||
   pathname==='/api/source'||/^\/api\/dramas\/\d{1,30}(?:\/episodes\/\d+)?$/.test(pathname);
 if(!supported)throw new TypeError('Unsupported API route');
 return '/api/json'+pathname.slice(4)+url.search;
}
