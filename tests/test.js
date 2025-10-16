import { readFile } from 'fs/promises';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import LeanYam from '@ultra-lean-code/yam';
import YamJam from '../lib/yamjam.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const testMetadataPath = join(__dirname, 'metadata', 'all-tests.yaml');
const testMetadataContent = await readFile(testMetadataPath, 'utf8');
const testMetadata = LeanYam.parse(testMetadataContent);

let passCount = 0;
let failCount = 0;

console.log(`Running ${testMetadata.scenarios.length} test scenarios...\n`);

for (let index = 0; index < testMetadata.scenarios.length; index++) {
  const scenario = testMetadata.scenarios[index];
  const scenarioNum = index + 1;
  const inputPath = join(__dirname, scenario.Given.inputFile.replace('./', ''));
  const outputPath = join(__dirname, scenario.Given.outputFile.replace('./', ''));

  try {
    const inputYAML = await YamJam.load(inputPath);

    const outputJSONContent = await readFile(outputPath, 'utf8');
    const outputJSON = JSON.parse(outputJSONContent);

    const matches = deepEqual(inputYAML, outputJSON);

    if (matches) {
      passCount++;
      console.log(`✓ Scenario ${scenarioNum}: PASS - ${scenario.Given.inputFile}`);
    } else {
      failCount++;
      console.error(`✗ Scenario ${scenarioNum}: FAIL - ${scenario.Given.inputFile}`);
      console.error(`  Expected: ${JSON.stringify(outputJSON, null, 2)}`);
      console.error(`  Got: ${JSON.stringify(inputYAML, null, 2)}`);
    }
  } catch (error) {
    failCount++;
    console.error(`✗ Scenario ${scenarioNum}: ERROR - ${scenario.Given.inputFile}`);
    console.error(`  ${error.message}`);
  }
}

console.log(`\n${passCount} passed, ${failCount} failed`);

if (failCount > 0) {
  process.exit(1);
}

function deepEqual(obj1, obj2) {
  if (obj1 === obj2) return true;

  if (obj1 == null || obj2 == null) return false;

  if (typeof obj1 !== typeof obj2) return false;

  if (typeof obj1 !== 'object') return obj1 === obj2;

  if (Array.isArray(obj1) !== Array.isArray(obj2)) return false;

  if (Array.isArray(obj1)) {
    if (obj1.length !== obj2.length) return false;
    for (let i = 0; i < obj1.length; i++) {
      if (!deepEqual(obj1[i], obj2[i])) return false;
    }
    return true;
  }

  const keys1 = Object.keys(obj1);
  const keys2 = Object.keys(obj2);

  if (keys1.length !== keys2.length) return false;

  for (const key of keys1) {
    if (!keys2.includes(key)) return false;
    if (!deepEqual(obj1[key], obj2[key])) return false;
  }

  return true;
}
