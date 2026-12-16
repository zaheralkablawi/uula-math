// SPDX-License-Identifier: UNLICENSED
// Backward compatibility on the reference examples (in the repository). The 5535 book equations are private
// and run with `npm run test:corpus` (test/corpus.js), never from here.
import { suite } from './compat-suite.js';
import { readGz, fixture } from './helpers.js';

suite('reference examples', readGz(fixture('reference-sources.json.gz')), readGz(fixture('reference-engine-de87e05.json.gz')));
