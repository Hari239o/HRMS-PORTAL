export const isSuperAdmin = (user) => {
  if (!user) return false;
  return user.role === 'admin' || user.email === 'harikishorereddy9908@gmail.com';
};

export const hasAdminAccess = (user) => {
  if (!user) return false;
  return isSuperAdmin(user) || user.role === 'hr';
};

export const hasApproverAccess = (user) => {
  if (!user) return false;
  return ['admin', 'hr', 'manager', 'post_sales', 'post sales'].includes(user.role) || isSuperAdmin(user);
};

export const getHrMode = () => {
  if (typeof window === 'undefined') return 'employees';
  const param = new URLSearchParams(window.location.search).get('view');
  if (param === 'mine' || param === 'employees') {
    window.localStorage.setItem('geonixa_hr_mode', param);
    return param;
  }
  return window.localStorage.getItem('geonixa_hr_mode') === 'mine' ? 'mine' : 'employees';
};

export const setHrMode = (mode) => {
  if (typeof window === 'undefined') return;
  const normalized = mode === 'mine' || mode === 'personal' ? 'mine' : 'employees';
  window.localStorage.setItem('geonixa_hr_mode', normalized);
  window.dispatchEvent(new CustomEvent('geonixa-hr-mode', { detail: normalized }));
};
