import { buildBridge } from "./native/build.js";

export default function globalSetup() {
  buildBridge();
}
