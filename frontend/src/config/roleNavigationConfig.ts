export interface NavItem {
    label: string;
    path: string;
    icon: any; // Lucide icon component
}

export interface RoleNavigationConfig {
    profilePath: string;
    showNotifications: boolean;
    additionalNavItems?: NavItem[];
}

const roleNavigationConfig: Record<string, RoleNavigationConfig> = {
    'job-seeker': {
        profilePath: '/profile',
        showNotifications: true,
        additionalNavItems: [],
    },
    'author': {
        profilePath: '/author/resources/profile',
        showNotifications: false,
        additionalNavItems: [],
    },
    'recruiter': {
        profilePath: '/recruiter/dashboard',
        showNotifications: true,
        additionalNavItems: [],
    },
    // Future roles can be added here without modifying DashboardNavbar
    // Example:
    // 'admin': {
    //   profilePath: '/admin/profile',
    //   showNotifications: true,
    //   additionalNavItems: [
    //     { label: 'Admin Panel', path: '/admin/dashboard', icon: Shield }
    //   ]
    // },
};

export function getRoleNavigationConfig(role: string | null): RoleNavigationConfig {
    if (!role) {
        return roleNavigationConfig['job-seeker'];
    }

    return roleNavigationConfig[role] || roleNavigationConfig['job-seeker'];
}
