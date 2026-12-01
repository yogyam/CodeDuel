import axios from 'axios';

const API_BASE_URL = `${import.meta.env.VITE_API_URL || 'http://localhost:8080'}/api`;

// Axios instance: sends the auth cookie, and the JWT from localStorage when present
// (Google sign-in hands the token back in the URL, so those users rely on the header).
const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

axiosInstance.interceptors.request.use((config) => {
  const token = localStorage.getItem('jwtToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

/**
 * Service for making HTTP requests to the backend
 */
const apiService = {
  /**
   * Creates a new game room
   * @param {String} handle Username of the host
   * @returns {Promise} Response with roomId
   */
  createRoom: async (handle) => {
    const response = await axiosInstance.post('/game/create-room', {
      handle
    });
    return response.data;
  },

  /**
   * Gets room information
   * @param {String} roomId The room ID
   * @returns {Promise} Room information
   */
  getRoomInfo: async (roomId) => {
    const response = await axiosInstance.get(`/game/room/${roomId}`);
    return response.data;
  },

  /**
   * Step 1 of problem generation: three candidate problems for the chosen filters
   * @param {Object} filters { category, difficulty, subtype }
   * @returns {Promise} { options: [{ title, concept, briefDescription }] }
   */
  generateTitles: async (filters) => {
    const response = await axiosInstance.post('/game/generate-titles', filters, {
      timeout: 30000
    });
    return response.data;
  },

  /**
   * Step 2 of problem generation: the full problem for the option the host picked
   * @param {Object} filters { category, difficulty, subtype }
   * @param {Object} selectedTitle One of the options from generateTitles
   * @returns {Promise} The generated problem
   */
  generateProblemFromTitle: async (filters, selectedTitle) => {
    const response = await axiosInstance.post('/game/generate-problem-from-title', {
      filter: filters,
      selectedTitle
    }, {
      timeout: 120000
    });
    return response.data;
  },

  /**
   * Health check
   * @returns {Promise} Health status
   */
  healthCheck: async () => {
    const response = await axiosInstance.get('/game/health');
    return response.data;
  }
};

export default apiService;
