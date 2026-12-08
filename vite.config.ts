import { defineConfig } from "vite";

export default defineConfig({
  plugins:[{
    name:"red-meridian-development-entry",
    apply:"serve",
    transformIndexHtml:{
      order:"pre",
      handler:html=>html.replace('<script defer src="./build/red-meridian.js"></script>', '<script type="module" src="/game.js"></script>')
    }
  }],
  oxc:{jsx:{runtime:"automatic"}},
  define:{"process.env.NODE_ENV": JSON.stringify("production")},
  build:{
    outDir:"build",
    lib:{entry:"game.js",name:"RedMeridian",formats:["iife"],fileName:()=>"red-meridian.js"}
  }
});

