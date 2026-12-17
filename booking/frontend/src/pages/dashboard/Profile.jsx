import axios from 'axios';
import { Camera, Loader2, Pencil, Save } from 'lucide-react';
import { useCallback, useContext, useEffect, useState } from 'react';
import { buttonClass, errorMessage } from '../../components/dashboard/helpers';
import { ErrorState, LoadingState } from '../../components/dashboard/ui';
import { toast } from 'react-toastify';
import { AppContext } from '../../context/AppContext';
import { initialsOnError, personImage } from '../../utils/images';

const PHONE_RE = /^[+()\d\s.-]{6,20}$/;

/** Field errors for the profile form (empty object = valid). */
function validate(values) {
  const errors = {};
  if (!values.name.trim()) errors.name = 'Enter your full name.';
  if (values.phone && !PHONE_RE.test(values.phone.trim())) {
    errors.phone = 'Use digits, spaces and + ( ) - only, e.g. +1 555 0100.';
  }
  if (values.dob && values.dob > new Date().toISOString().slice(0, 10)) {
    errors.dob = 'Date of birth can\'t be in the future.';
  }
  return errors;
}

export default function Profile() {
  const { backendUrl, token } = useContext(AppContext);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [errors, setErrors] = useState({});

  // Form state
  const [editMode, setEditMode] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    gender: '',
    dob: '',
    bloodtype: '',
    address: {
      line1: '',
      line2: '',
      city: '',
      state: '',
      zipCode: ''
    }
  });

  const fetchProfile = useCallback(async () => {
    setLoadError('');
    try {
      const { data } = await axios.get(`${backendUrl}/api/user/get-profile`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (data.success) {
        setProfile(data.userData);
        setFormData({
          name: data.userData.name || '',
          phone: data.userData.phone || '',
          gender: data.userData.gender || '',
          dob: data.userData.dob ? data.userData.dob.split('T')[0] : '',
          bloodtype: data.userData.bloodtype || '',
          address: data.userData.address || {
            line1: '',
            line2: '',
            city: '',
            state: '',
            zipCode: ''
          }
        });
      } else {
        setLoadError(data.message);
      }
    } catch (err) {
      setLoadError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [backendUrl, token]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  // Leaving edit mode without saving puts the saved values back
  function cancelEdit() {
    setEditMode(false);
    setErrors({});
    setImageFile(null);
    setImagePreview(null);
    if (profile) {
      setFormData({
        name: profile.name || '',
        phone: profile.phone || '',
        gender: profile.gender || '',
        dob: profile.dob ? profile.dob.split('T')[0] : '',
        bloodtype: profile.bloodtype || '',
        address: profile.address || { line1: '', line2: '', city: '', state: '', zipCode: '' }
      });
    }
  }

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    if (errors[name]) setErrors(prev => ({ ...prev, [name]: undefined }));
    if (name.includes('.')) {
      const [parent, child] = name.split('.');
      setFormData(prev => ({
        ...prev,
        [parent]: {
          ...prev[parent],
          [child]: value
        }
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: value
      }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const found = validate(formData);
    setErrors(found);
    const firstInvalid = Object.keys(found)[0];
    if (firstInvalid) {
      document.getElementById(`profile-${firstInvalid}`)?.focus();
      return;
    }
    setSaving(true);

    try {
      const formDataToSend = new FormData();
      Object.keys(formData).forEach(key => {
        if (key === 'address') {
          formDataToSend.append(key, JSON.stringify(formData[key]));
        } else {
          formDataToSend.append(key, formData[key]);
        }
      });

      if (imageFile) {
        formDataToSend.append('image', imageFile);
      }

      const { data } = await axios.post(
        `${backendUrl}/api/user/update-profile`,
        formDataToSend,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'multipart/form-data'
          }
        }
      );

      if (data.success) {
        toast.success('Profile updated successfully');
        fetchProfile();
        setEditMode(false);
        setErrors({});
        setImageFile(null);
        setImagePreview(null);
      } else {
        toast.error(data.message);
      }
    } catch (err) {
      toast.error(errorMessage(err, 'Error updating profile'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState label="Loading your profile..." />;

  if (loadError) {
    return (
      <ErrorState
        title="We couldn't load your profile"
        message={loadError}
        onRetry={() => { setLoading(true); fetchProfile(); }}
      />
    );
  }

  const avatarUrl = imagePreview
    ? imagePreview
    : personImage(profile?.image, profile?.name, backendUrl);

  const inputClass =
    'w-full bg-medical-surface text-white border border-medical-line rounded-lg px-4 py-2.5 placeholder-medical-muted ' +
    'focus:outline-none focus:border-medical-blue focus:ring-2 focus:ring-medical-blue/40 ' +
    'disabled:bg-medical-base disabled:border-medical-surface disabled:text-medical-text disabled:cursor-default';
  const labelClass = 'block text-sm text-medical-subtle mb-2';
  const card = 'bg-medical-deep rounded-xl p-5 sm:p-6 border border-medical-surface';

  const field = (name, label, props = {}) => (
    <div>
      <label htmlFor={`profile-${name}`} className={labelClass}>{label}</label>
      <input
        id={`profile-${name}`}
        name={name}
        value={name.startsWith('address.') ? formData.address[name.split('.')[1]] ?? '' : formData[name]}
        onChange={handleInputChange}
        disabled={!editMode}
        className={`${inputClass} ${errors[name] ? '!border-red-400' : ''}`}
        type="text"
        aria-invalid={errors[name] ? true : undefined}
        aria-describedby={errors[name] ? `profile-${name}-error` : undefined}
        {...props}
      />
      {errors[name] && (
        <p id={`profile-${name}-error`} className="mt-1.5 text-sm text-red-300">{errors[name]}</p>
      )}
    </div>
  );

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <form onSubmit={handleSubmit} noValidate className="space-y-6" aria-busy={saving}>
        {/* Profile Image + edit toggle */}
        <section className={`${card} flex flex-col sm:flex-row items-center gap-5`}>
          <div className="relative flex-shrink-0">
            <img
              src={avatarUrl}
              onError={initialsOnError(profile?.name)}
              alt={imagePreview ? 'New profile photo preview' : 'Your profile photo'}
              className="w-28 h-28 rounded-full object-cover border-4 border-medical-blue"
            />
            {editMode && (
              <label
                className="absolute bottom-0 right-0 p-2 bg-medical-blue rounded-full cursor-pointer hover:bg-medical-blue-hover transition-colors focus-within:ring-2 focus-within:ring-medical-light-blue focus-within:ring-offset-2 focus-within:ring-offset-medical-deep"
                title="Change photo"
              >
                <Camera className="w-5 h-5 text-white" aria-hidden="true" />
                <span className="sr-only">Change profile photo</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="sr-only"
                />
              </label>
            )}
          </div>
          <div className="flex-1 text-center sm:text-left min-w-0">
            <h2 className="text-xl font-medium text-white break-words">{profile?.name}</h2>
            <p className="text-sm text-medical-subtle break-words">{profile?.email}</p>
            {editMode && (
              <p className="mt-2 text-sm text-medical-light-blue">
                {imageFile ? `New photo selected: ${imageFile.name}` : 'Use the camera button to change your photo.'}
              </p>
            )}
          </div>
          {!editMode && (
            <button
              type="button"
              onClick={() => setEditMode(true)}
              className={`${buttonClass.primary} w-full sm:w-auto`}
            >
              <Pencil className="w-4 h-4" aria-hidden="true" />
              Edit profile
            </button>
          )}
        </section>

        {/* Personal Information */}
        <section className={card} aria-labelledby="personal-heading">
          <h3 id="personal-heading" className="text-lg font-medium text-white mb-4">Personal information</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {field('name', 'Full name', { autoComplete: 'name', required: true })}
            {field('phone', 'Phone', { type: 'tel', autoComplete: 'tel' })}
            <div>
              <label htmlFor="profile-gender" className={labelClass}>Gender</label>
              <select
                id="profile-gender"
                name="gender"
                value={formData.gender}
                onChange={handleInputChange}
                disabled={!editMode}
                className={inputClass}
              >
                <option value="">Not specified</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
            {field('dob', 'Date of birth', { type: 'date', autoComplete: 'bday', max: new Date().toISOString().slice(0, 10) })}
            <div>
              <label htmlFor="profile-bloodtype" className={labelClass}>Blood type</label>
              <select
                id="profile-bloodtype"
                name="bloodtype"
                value={formData.bloodtype}
                onChange={handleInputChange}
                disabled={!editMode}
                className={inputClass}
              >
                <option value="">Not specified</option>
                {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(bt => (
                  <option key={bt} value={bt}>{bt}</option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* Address Information */}
        <section className={card} aria-labelledby="address-heading">
          <h3 id="address-heading" className="text-lg font-medium text-white mb-4">Address</h3>
          <div className="grid grid-cols-1 gap-5">
            {field('address.line1', 'Address line 1', { autoComplete: 'address-line1' })}
            {field('address.line2', 'Address line 2 (optional)', { autoComplete: 'address-line2' })}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              {field('address.city', 'City', { autoComplete: 'address-level2' })}
              {field('address.state', 'State / region', { autoComplete: 'address-level1' })}
              {field('address.zipCode', 'Postal code', { autoComplete: 'postal-code' })}
            </div>
          </div>
        </section>

        {editMode && (
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 sticky bottom-4 sm:static bg-medical-base/90 sm:bg-transparent p-3 sm:p-0 -mx-3 sm:mx-0 rounded-xl backdrop-blur sm:backdrop-blur-none">
            <button
              type="button"
              onClick={cancelEdit}
              disabled={saving}
              className={buttonClass.secondary}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className={buttonClass.primary}
            >
              {saving
                ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                : <Save className="w-4 h-4" aria-hidden="true" />}
              {saving ? 'Saving...' : 'Save changes'}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
