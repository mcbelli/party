#!/bin/bash
# Gets a 2018 Chrome and an older copy of Safari's JavaScript engine, then runs old/check.mjs.
set -e
cd "$(dirname "$0")"; T="${OLD_TOOLS:-$PWD/.old-tools}"; mkdir -p "$T"
if [ ! -x "$T/chrome" ]; then
  (cd "$T" && npm pack chrome-aws-lambda@64.0.3264 --silent >/dev/null && tar xzf chrome-aws-lambda-*.tgz)
  node -e "const z=require('zlib'),f=require('fs'),p=require('path');const w=d=>f.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?w(p.join(d,e.name)):[p.join(d,e.name)]);const a=w('$T/package').find(x=>/\.(br|gz)$/.test(x)),b=f.readFileSync(a);f.writeFileSync('$T/chrome',a.endsWith('br')?z.brotliDecompressSync(b):z.gunzipSync(b),{mode:0o755})"
fi
if [ ! -x "$T/safari-engine" ]; then
  curl -sSfL -o "$T/webkit.tgz" https://github.com/oven-sh/WebKit/releases/download/may20/bun-webkit-linux-amd64.tar.gz
  tar xzf "$T/webkit.tgz" -C "$T"; L="$T/bun-webkit/lib"
  clang++ -O1 -o "$T/safari-engine" old/safari-engine.cpp -fuse-ld=lld -Wl,--start-group "$L/libJavaScriptCore.a" "$L/libWTF.a" "$L/libbmalloc.a" "$L/libicui18n.a" "$L/libicuuc.a" "$L/libicudata.a" -Wl,--end-group -lpthread -ldl -latomic
  rm -rf "$T/webkit.tgz" "$T/bun-webkit" "$T/package" "$T"/chrome-aws-lambda-*.tgz
fi
OLD_CHROME="$T/chrome" SAFARI_ENGINE="$T/safari-engine" node old/check.mjs
