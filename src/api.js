import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_URL;

const api = axios.create({
  baseURL: BASE_URL,
  headers: {
    // Prevents ngrok's browser-warning page from intercepting API requests.
    // Safe to include on all environments — non-ngrok servers simply ignore it.
    'ngrok-skip-browser-warning': 'true',
  },
});

api.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  res => res,
  err => {
    const status = err.response?.status;

    if (status === 401 && !err.config.url.includes('/api/auth/login')) {
      localStorage.clear();
      window.location.href = '/login';
    }

    return Promise.reject(err);
  }
);

// ── Auth ──────────────────────────────────────────────────────────────────────
export const login = (data) => api.post('/api/auth/login', data);

// ── IT Portal ─────────────────────────────────────────────────────────────────
export const itCreateSponsor         = (data)  => api.post('/api/it/sponsors', data);
export const itGetSponsors           = ()      => api.get('/api/it/sponsors');
export const itCreateTeacher         = (data)  => api.post('/api/it/teachers', data);
export const itGetTeachers           = ()      => api.get('/api/it/teachers');
export const itAssignTeacher         = (data)  => api.post('/api/it/assignments', data);
export const itUnassignTeacher       = (data)  => api.delete('/api/it/assignments', { data });
export const itGetTeachersForSponsor = (id)    => api.get(`/api/it/sponsors/${id}/teachers`);
export const itGetSponsorsForTeacher = (id)    => api.get(`/api/it/teachers/${id}/sponsors`);

// ── Template Management (IT) ──────────────────────────────────────────────────
export const createTemplate   = (data) => api.post('/api/it/templates', data);
export const getAllTemplates   = ()     => api.get('/api/it/templates');
export const activateTemplate = (id)   => api.put(`/api/it/templates/${id}/activate`);

// ── Sponsor Template Access (read-only) ───────────────────────────────────────
export const getActiveTemplate = () => api.get('/api/sponsor/templates/active');

// ── Sponsor - Students ────────────────────────────────────────────────────────
export const addStudentsBulk    = (data) => api.post('/api/sponsor/students/bulk', data);
export const getSponsorStudents = ()     => api.get('/api/sponsor/students');
export const deleteStudent      = (id)  => api.delete(`/api/sponsor/students/${id}`);

// ── Sponsor - Teachers ────────────────────────────────────────────────────────
export const getSponsorTeachers = () => api.get('/api/sponsor/teachers');

// ── Sponsor - Grade Sheets ────────────────────────────────────────────────────
export const getAllGradeSheetStatus = ()           => api.get('/api/sponsor/gradesheets');
export const getCompiledGradeSheet  = (studentId)  => api.get(`/api/sponsor/gradesheets/${studentId}`);

// ── Teacher ───────────────────────────────────────────────────────────────────
export const getTeacherTemplate = ()     => api.get('/api/teacher/template');
export const getTeacherStudents = ()     => api.get('/api/teacher/students');
export const submitGrade        = (data) => api.post('/api/teacher/grades', data);
export const getMyGrades        = ()     => api.get('/api/teacher/grades/my');

export default api;