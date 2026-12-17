// Loads a public list (departments or doctors) with loading/error state and a retry function.
import axios from 'axios';
import { useCallback, useContext, useEffect, useState } from 'react';
import { AppContext } from '../../context/AppContext';

const ENDPOINTS = {
  departments: { path: '/api/departments/getalldepartments', key: 'departments', noun: 'departments' },
  doctors: { path: '/api/doctor/list', key: 'doctors', noun: 'doctors' },
};

/** Turns an axios error (or an unsuccessful API reply) into a sentence for the user. */
function errorMessage(err, fallback) {
  if (!err) return fallback;
  if (err.response?.data?.message) return err.response.data.message;
  if (!err.response) return 'We could not reach the server. Check your connection and try again.';
  return fallback;
}

export default function usePublicList(kind) {
  const { backendUrl } = useContext(AppContext);
  const { path, key, noun } = ENDPOINTS[kind];
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    axios
      .get(`${backendUrl}${path}`)
      .then(({ data }) => {
        if (cancelled) return;
        if (data.success) setItems(data[key] || []);
        else setError(data.message || `We could not load the ${noun}.`);
      })
      .catch(err => {
        if (!cancelled) setError(errorMessage(err, `We could not load the ${noun}.`));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [backendUrl, path, key, noun, attempt]);

  const retry = useCallback(() => setAttempt(a => a + 1), []);

  return { items, loading, error, retry };
}
