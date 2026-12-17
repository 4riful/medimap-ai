/* eslint-disable react/prop-types -- context providers only take children; the project does not depend on prop-types */
import { createContext, useState } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import config from "../config";
import { toastApiError } from "../components/shell/apiError";

export const DoctorContext = createContext();

const DoctorContextProvider = (props) => {
  const backendUrl = config.backendUrl;
  const [dToken, setDToken] = useState(localStorage.getItem("dToken") || "");
  const [appointments, setAppointments] = useState([]);
  const [dashData, setDashData] = useState({});
  const [profileData, setProfileData] = useState({});
  const [doctorStats, setDoctorStats] = useState({
    booked: 0,
    cancelled: 0,
    completed: 0,
  });

  const authHeader = { Authorization: `Bearer ${dToken}` };

  const getAppointments = async () => {
    try {
      const { data } = await axios.get(
        `${backendUrl}/api/appointments/doctor`,
        { headers: authHeader }
      );
      if (data.success) {
        setAppointments(data.appointments.reverse());
        return true;
      } else {
        toast.error(data.message);
        return false;
      }
    } catch (error) {
      toastApiError(error);
      return false;
    }
  };

  const getProfileData = async () => {
    try {
      const { data } = await axios.get(
        `${backendUrl}/api/doctor/profile`,
        { headers: authHeader }
      );
      if (data.success && data.profileData) {
        setProfileData(data.profileData);
        return true;
      } else {
        toast.error(data.message || "Couldn't load your profile.");
        return false;
      }
    } catch (error) {
      toastApiError(error);
      return false;
    }
  };

  const updateDoctorProfile = async (updatedData) => {
    try {
      const { data } = await axios.post(
        `${backendUrl}/api/doctor/update-profile`,
        updatedData,
        { headers: authHeader }
      );
      if (data.success) {
        toast.success(data.message);
        setProfileData(data.profileData);
        return true;
      } else {
        toast.error(data.message);
        return false;
      }
    } catch (error) {
      toastApiError(error);
      return false;
    }
  };

  const cancelAppointment = async (appointmentId) => {
    try {
      const { data } = await axios.delete(
        `${backendUrl}/api/appointments/doctor/${appointmentId}`,
        { headers: authHeader }
      );
      if (data.success) {
        toast.success(data.message);
        getAppointments();
        getDashData();
        return true;
      } else {
        toast.error(data.message);
        return false;
      }
    } catch (error) {
      toastApiError(error);
      return false;
    }
  };

  const completeAppointment = async (appointmentId) => {
    try {
      const { data } = await axios.put(
        `${backendUrl}/api/appointments/doctor/complete/${appointmentId}`,
        {},
        { headers: authHeader }
      );
      if (data.success) {
        toast.success(data.message);
        getAppointments();
        getDashData();
        return true;
      } else {
        toast.error(data.message);
        return false;
      }
    } catch (error) {
      toastApiError(error);
      return false;
    }
  };

  const getDashData = async () => {
    try {
      const { data } = await axios.get(
        `${backendUrl}/api/doctor/dashboard`,
        { headers: authHeader }
      );
      if (data.success) {
        setDashData(data.dashData);
        return true;
      } else {
        toast.error(data.message);
        return false;
      }
    } catch (error) {
      toastApiError(error);
      return false;
    }
  };

  const getDoctorStats = async () => {
    try {
      const { data } = await axios.get(
        `${backendUrl}/api/statistics/doctor`,
        { headers: authHeader }
      );
      if (data.success) {
        setDoctorStats({
          booked: data.statistics.booked || 0,
          cancelled: data.statistics.cancelled || 0,
          completed: data.statistics.completed || 0,
        });
        return true;
      } else {
        toast.error(data.message);
        return false;
      }
    } catch (error) {
      toastApiError(error);
      return false;
    }
  };

  const value = {
    dToken,
    setDToken,
    backendUrl,
    appointments,
    getAppointments,
    cancelAppointment,
    completeAppointment,
    dashData,
    getDashData,
    profileData,
    getProfileData,
    updateDoctorProfile,
    doctorStats,
    getDoctorStats,
  };

  return (
    <DoctorContext.Provider value={value}>
      {props.children}
    </DoctorContext.Provider>
  );
};

export default DoctorContextProvider;
