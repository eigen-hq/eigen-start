import "@cell/ui/tokens.css";
import "@cell/ui/base.css";
import "@fontsource-variable/plus-jakarta-sans";
import "../ds/base.css";
import "./mate.css";
import { mount } from "svelte";
import { lang } from "../lib/words/index.ts";
import Mate from "./Mate.svelte";

document.documentElement.lang = lang;
mount(Mate, { target: document.getElementById("app")! });
