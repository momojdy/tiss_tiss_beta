const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { setTimeout: delay } = require('node:timers/promises');

module.exports = async function verifyApproval({ page, button, text, label, requests, screenshot, reviewer, applicationId, documentBytes, evidence, approvedBusiness }) {
  const name = 'Census Approval Workspace';
  await label('Work email').fill(reviewer.email);
  await label('Password').fill(reviewer.password);
  await button('Sign in').tap();
  await text('Operations Queue').waitFor({ timeout: 25000 });
  await label('Search business, reviewer, service').fill(applicationId);
  await text(name).tap();
  await text('Server-submitted documents').waitFor();
  await button('View file').first().waitFor();
  const unlinkedProfileLinks = await button('Open business profile').count();

  await button('View file').first().tap();
  let signedRead;
  for (let attempt = 0; !signedRead && attempt < 100; attempt++) {
    signedRead = requests.find(row => row.documentHash);
    if (!signedRead) await delay(100);
  }
  assert.equal(signedRead?.status, 200, 'The signed document must open through the approved reviewer session');
  assert.equal(signedRead.documentHash, createHash('sha256').update(documentBytes).digest('hex'));
  const sign = requests.find(row => row.method === 'POST' && row.path.startsWith('/storage/v1/object/sign/'));
  assert.equal(sign?.status, 200);
  for (const other of page.context().pages()) if (other !== page) await other.close();
  await screenshot('admin-application-before-verification');

  for (const remaining of [2, 1, 0]) {
    await button('Verify').first().tap();
    await button('Verify').nth(remaining).waitFor({ state: 'hidden' });
    // The reload temporarily removes every action. Wait for the document rows
    // to return before treating a hidden Verify button as a saved decision.
    await button('View file').nth(2).waitFor();
    assert.equal(await button('Verify').count(), remaining);
  }
  await button('Approve').tap();
  await text('Approval creates the applicant’s first workspace. Feature and publishing requirements still apply.').waitFor();
  await screenshot('admin-first-workspace-confirmation');
  await button('Approve').last().tap();
  await text('Approved · ' + name).waitFor();
  const workspaceId = approvedBusiness();
  assert.match(workspaceId, /^[0-9a-f-]{36}$/);

  await button('Closed').tap();
  await text(name).tap();
  await text(workspaceId).waitFor();
  await button('Open business profile').tap();
  await text('Business profile').waitFor();
  await text(workspaceId).waitFor();
  await screenshot('admin-approved-workspace-profile');
  assert.equal(unlinkedProfileLinks, 0, 'A profile link requires a linked workspace');
  assert.equal(requests.filter(row => row.path.endsWith('/wantiss_admin_set_application_document_status') && row.status === 204).length, 3);
  assert.equal(requests.filter(row => row.path.endsWith('/wantiss_admin_review_business_application') && row.status === 204).length, 1);
  evidence.adminApproval = { workspaceId, documentsVerified: 3, signedReadStatus: 200, signedDocumentHash: signedRead.documentHash, linkedProfileOpened: true };
};
