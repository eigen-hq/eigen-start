// The marks of the tools a person connects (simple-icons, CC0; the marks stay
// their owners' and only name their software here). Their own file: only the
// page Tools shows them. A tool without one shows its initials.
import type { Logo } from "@cell/ui/logos";
import {
  siAirtable, siAkiflow, siAtlassian, siBasecamp, siBitly, siCaldotcom, siCalendly, siClickup, siCoda, siDeepl, siEgnyte, siEvernote, siFathom, siFramer,
  siGitlab, siGmail, siGooglecalendar, siGoogledrive, siLinear, siLucid, siMailchimp, siMake, siMiro, siMixpanel, siNetlify, siNotion, siPosthog, siSentry,
  siSupabase, siTicktick, siTodoist, siWebflow, siWix, siWordpress, siZapier,
} from "simple-icons";
import slack from "./logos/slack.svg?url&no-inline";

const all = [
  siAirtable, siAkiflow, siAtlassian, siBasecamp, siBitly, siCaldotcom, siCalendly, siClickup, siCoda, siDeepl, siEgnyte, siEvernote, siFathom, siFramer,
  siGitlab, siGmail, siGooglecalendar, siGoogledrive, siLinear, siLucid, siMailchimp, siMake, siMiro, siMixpanel, siNetlify, siNotion, siPosthog, siSentry,
  siSupabase, siTicktick, siTodoist, siWebflow, siWix, siWordpress, siZapier,
];
export const marks: ReadonlyMap<string, Logo> = new Map<string, Logo>([...all.map(({ slug, path, hex, title }) => [slug === "caldotcom" ? "calcom" : slug, { path, hex, title }] as const), ["slack", { url: slack }]]);
/** The mark of a tool by the name the platform files it under ("google-calendar"). */
export const mark = (name: string) => marks.get(name.replaceAll("-", ""));
