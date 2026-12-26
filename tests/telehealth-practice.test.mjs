import test from 'node:test';
import assert from 'node:assert/strict';
import {virtualReady,virtualReadinessItems} from '../src/lib/telehealth-practice.ts';
test('practice visit only opens after sample check-in and all readiness items',()=>{
 assert.equal(virtualReady('Scheduled',virtualReadinessItems),false);
 assert.equal(virtualReady('Checked in',virtualReadinessItems.slice(0,2)),false);
 assert.equal(virtualReady('Checked in',virtualReadinessItems),true);
 assert.equal(virtualReady('Completed',virtualReadinessItems),false);
});
