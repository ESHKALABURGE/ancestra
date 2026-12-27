import briaroth from "../content/classes/briaroth.json";
import emberoth from "../content/classes/emberoth.json";
import gravorn from "../content/classes/gravorn.json";
import noctharn from "../content/classes/noctharn.json";
import thalune from "../content/classes/thalune.json";
import zephyrn from "../content/classes/zephyrn.json";
import { creatureClassSchema, type CreatureClass } from "../packages/contracts/src/index.ts";

// The one place the server gets the list of classes from. Everything else reads CLASSES and never a class file.
//
// The files are Jason's, in content/classes/. To add a class, import its file and list it here.
//
// The made-up classes in packages/game-rules/src/placeholders/ must never be shown to a player, so they are
// never listed here. Tests swap this list for them instead (see convex/test.classes.ts).
const CLASS_FILES: unknown[] = [briaroth, emberoth, gravorn, noctharn, thalune, zephyrn];

export const CLASSES: CreatureClass[] = CLASS_FILES.map((file) => creatureClassSchema.parse(file));
