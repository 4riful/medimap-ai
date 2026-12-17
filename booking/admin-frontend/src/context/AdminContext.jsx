/* eslint-disable react/prop-types -- context providers only take children; the project does not depend on prop-types */
import { createContext, useState, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import config from '../config';
import { toastApiError } from '../components/shell/apiError';

export const AdminContext = createContext();

const AdminContextProvider = ({ children }) => {
  const backendUrl = config.backendUrl;
  const [aToken, setAToken] = useState(localStorage.getItem('aToken') || '');

  const [doctors, setDoctors] = useState([]);
  const [dashData, setDashData] = useState(null); // GET /api/admin/dashboard
  const [statsData, setStatsData] = useState(null); // GET /api/statistics/admin

  const getAdminDashboardData = useCallback(async () => {
    if (!aToken) return false;
    try {
      const { data } = await axios.get(`${backendUrl}/api/admin/dashboard`, {
        headers: { Authorization: `Bearer ${aToken}` },
      });
      if (data.success) {
        setDashData(data.dashData);
        return true;
      } else {
        toast.error(data.message);
        setDashData(null);
        return false;
      }
    } catch (error) {
      toastApiError(error);
      setDashData(null);
      return false;
    }
  }, [aToken, backendUrl]);

  const getAppointmentStats = useCallback(async () => {
    if (!aToken) return false;
    try {
      const { data } = await axios.get(`${backendUrl}/api/statistics/admin`, {
        headers: { Authorization: `Bearer ${aToken}` },
      });
      if (data.success) {
        setStatsData(data);
        return true;
      } else {
        toast.error(data.message);
        setStatsData(null);
        return false;
      }
    } catch (error) {
      toastApiError(error);
      setStatsData(null);
      return false;
    }
  }, [aToken, backendUrl]);

  const getAllDoctors = async () => {
    if (!aToken) return false;
    try {
      const { data } = await axios.get(`${backendUrl}/api/admin/all-doctors`, {
        headers: { Authorization: `Bearer ${aToken}` },
      });
      if (data.success) {
        setDoctors(data.doctors);
        return true;
      }
      toast.error(data.message);
      return false;
    } catch (error) {
      toastApiError(error);
      return false;
    }
  };

  const value = {
    aToken,
    setAToken,
    backendUrl,

    dashData,
    getAdminDashboardData,
    statsData,
    getAppointmentStats,
    doctors,
    getAllDoctors,
  };

  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
};

export default AdminContextProvider;
