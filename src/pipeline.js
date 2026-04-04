
import { generateUI } from "./agent.js";

export async function runPipeline(input){
  return await generateUI(input);
}
