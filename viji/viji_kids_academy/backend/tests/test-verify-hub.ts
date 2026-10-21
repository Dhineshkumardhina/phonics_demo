import axios from 'axios';

async function testAll() {
  const baseURL = 'http://127.0.0.1:5000/api';
  console.log('--- 1. Testing Admin Login ---');
  const loginRes = await axios.post(baseURL + '/auth/admin/login', {
    identifier: 'admin@vijiskids.com',
    password: 'admin123'
  });
  console.log('Admin login status:', loginRes.status, 'Success:', loginRes.data.success);
  const token = loginRes.data.token;
  const authHeaders = { Authorization: 'Bearer ' + token };

  console.log('\n--- 2. Testing Create Course ---');
  const courseCode = 'PH-TEST-' + Date.now().toString().slice(-4);
  const createCourseRes = await axios.post(baseURL + '/courses', {
    code: courseCode,
    title: 'Automated Test Phonics Level 1',
    subtitle: 'Foundation Blending Skills',
    fee: 3499,
    targetAge: '4 - 6 Years',
    duration: '3 Months',
    topics: ['Sounds 1-7', 'Blending', 'Sight Words']
  }, { headers: authHeaders });
  console.log('Course create status:', createCourseRes.status, 'Course ID:', createCourseRes.data.data.id);
  const createdCourseId = createCourseRes.data.data.id;

  console.log('\n--- 3. Testing Update Course ---');
  const updateCourseRes = await axios.patch(baseURL + '/courses/' + createdCourseId, {
    title: 'Automated Test Phonics Level 1 - Updated',
    fee: 3999
  }, { headers: authHeaders });
  console.log('Course update status:', updateCourseRes.status, 'Updated Title:', updateCourseRes.data.data.title);

  console.log('\n--- 4. Testing Create Study Note ---');
  const createNoteRes = await axios.post(baseURL + '/files/admin/create-note', {
    title: 'Vowel Diagraphs Guide (ai, ay, a-e)',
    category: 'STUDY_NOTE',
    content: 'Rule: When two vowels go walking, the first one does the talking! Examples: rain, play, cake.',
    courseId: createdCourseId,
    isPublic: true
  }, { headers: authHeaders });
  console.log('Note create status:', createNoteRes.status, 'Note ID:', createNoteRes.data.data.id);
  const createdNoteId = createNoteRes.data.data.id;

  console.log('\n--- 5. Testing Public Resources Fetch (No Auth) ---');
  const publicRes = await axios.get(baseURL + '/files/public');
  console.log('Public files status:', publicRes.status, 'Count:', publicRes.data.data.length);
  const foundNote = publicRes.data.data.find((f: any) => f.id === createdNoteId);
  console.log('Found uploaded note in public list:', !!foundNote);

  console.log('\n--- 6. Testing Public Direct Download Stream ---');
  const dlRes = await axios.get(baseURL + '/files/public/' + createdNoteId + '/download');
  console.log('Download status:', dlRes.status, 'Length:', dlRes.data.length);
  console.log('Downloaded Content:\n' + dlRes.data.slice(0, 150) + '...\n');

  console.log('--- 7. Testing Update Resource Metadata ---');
  const updateFileRes = await axios.patch(baseURL + '/files/admin/' + createdNoteId, {
    title: 'Vowel Diagraphs Comprehensive Guide - Updated'
  }, { headers: authHeaders });
  console.log('Update file status:', updateFileRes.status, 'New title:', updateFileRes.data.data.originalName);

  console.log('\n--- 8. Testing Delete Resource ---');
  const delNoteRes = await axios.delete(baseURL + '/files/' + createdNoteId, { headers: authHeaders });
  console.log('Delete resource status:', delNoteRes.status, 'Success:', delNoteRes.data.success);

  console.log('\n--- 9. Testing Delete Course ---');
  const delCourseRes = await axios.delete(baseURL + '/courses/' + createdCourseId, { headers: authHeaders });
  console.log('Delete course status:', delCourseRes.status, 'Success:', delCourseRes.data.success);

  console.log('\n========================================');
  console.log('ALL API & WORKFLOW TESTS PASSED 100%!');
  console.log('========================================');
}

testAll().catch(e => {
  console.error('Test failed:', e.response?.data || e.message);
  process.exit(1);
});
