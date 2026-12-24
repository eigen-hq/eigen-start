import "@cell/ui/tokens.css";
import "@cell/ui/base.css";
import "@fontsource-variable/plus-jakarta-sans";
import "./ds/base.css";
import "./start/laptop.css";
import "./start/phone.css";
import "./start/more.css";
import { mount } from "svelte";
import App from "./App.svelte";
import { lang } from "./lib/words/index.ts";

document.documentElement.lang = lang;
mount(App, { target: document.getElementById("app")! });
