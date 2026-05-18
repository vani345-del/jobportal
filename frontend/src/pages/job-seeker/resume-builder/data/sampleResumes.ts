/**
 * Sample resume data for template previews
 * Based on real resume formats with anonymized data
 */
import type { ResumeContent } from '../../../../store/slices/resume-builder/editorSlice';

export const sampleResumesData: Record<string, string>[] = [
    // Resume 1: Infrastructure/Virtualization Administrator
    // Updated to match templates 165/166/167 structure (no summary, educations first)
    {
        '{{full_name}}': 'John Smith',
        '{{first_name}}': 'John',
        '{{last_name}}': 'Smith',
        '{{headline}}': 'Virtualization Administrator',
        '{{email}}': 'john.smith@email.com',
        '{{phone}}': '(555) 123-4567',
        '{{linkedin}}': 'linkedin.com/in/johnsmith',
        '{{github}}': 'github.com/johnsmith',
        '{{website}}': '',
        '{{address}}': 'Cincinnati, United States',
        '{{experiences}}': `
            <div style="margin-bottom: 16px;">
                <div style="font-weight: 600; font-size: 16px;">Infrastructure Engineer</div>
                <div style="color: #666; font-size: 14px;">Tech Solutions Inc | 02/2024 - Present | United States</div>
                <ul style="font-size: 14px; margin-top: 4px; padding-left: 20px;">
                    <li>Managed backup and recovery operations for 500+ virtual machines using Veeam Backup & Replication and Rubrik, achieving 99.99% recovery success rate</li>
                    <li>Deployed, configured, and maintained VMware vSphere environments (vSphere 6x/7.x/8.x), including vCenter Server, ESXi hosts, clusters, HA, DRS, and vMotion features</li>
                    <li>Administered ESXi hosts and virtual machines across multi-cluster setups, performing provisioning, patching, upgrades, and resource allocation</li>
                    <li>Monitored system performance, capacity, and availability using vRealize Operations and native tools</li>
                    <li>Administered Nutanix environments using Prism Central and Prism Element, monitoring cluster health, capacity trends, and performance</li>
                </ul>
            </div>
            <div style="margin-bottom: 16px;">
                <div style="font-weight: 600; font-size: 16px;">Virtual Infrastructure Engineer</div>
                <div style="color: #666; font-size: 14px;">University Systems | 08/2022 - 04/2024 | Cincinnati, United States</div>
                <ul style="font-size: 14px; margin-top: 4px; padding-left: 20px;">
                    <li>Led troubleshooting and resolution of Veeam Backup & Replication issues, reducing backup job failure rate by 60%</li>
                    <li>Performed advanced troubleshooting on Cisco UCS environments integrated with VMware</li>
                    <li>Configured and managed Veeam and Rubrik solutions for enterprise-wide backup, replication, and disaster recovery testing</li>
                    <li>Used Nutanix Move to migrate virtual machines from VMware/legacy hosts to AHV with minimal downtime</li>
                </ul>
            </div>
            <div style="margin-bottom: 16px;">
                <div style="font-weight: 600; font-size: 16px;">Senior Software Engineer</div>
                <div style="color: #666; font-size: 14px;">Cloud Services Ltd | 09/2021 - 07/2022 | Pune, India</div>
                <ul style="font-size: 14px; margin-top: 4px; padding-left: 20px;">
                    <li>Provided in-depth troubleshooting for Veeam backup failures, including VM snapshot creation/removal errors</li>
                    <li>Managed daily ESXi host and cluster administration, including performance tuning and capacity planning</li>
                    <li>Planned and executed patching cycles for RHEL/Ubuntu hosts, validated services post-patch</li>
                </ul>
            </div>
            <div style="margin-bottom: 16px;">
                <div style="font-weight: 600; font-size: 16px;">Systems Administrator</div>
                <div style="color: #666; font-size: 14px;">DataCenter Solutions | 03/2019 - 08/2021 | Mumbai, India</div>
                <ul style="font-size: 14px; margin-top: 4px; padding-left: 20px;">
                    <li>Administered VMware ESXi 6.5/6.7 environments supporting 200+ virtual machines across production and development</li>
                    <li>Implemented automated backup solutions using Veeam, achieving 99.5% backup success rate</li>
                    <li>Managed Windows Server and Linux infrastructure, including Active Directory, DNS, and DHCP services</li>
                    <li>Performed hardware maintenance and upgrades on Dell PowerEdge and HPE ProLiant servers</li>
                </ul>
            </div>
        `,
        '{{educations}}': `
            <div style="margin-bottom: 16px;">
                <div style="font-weight: 600; font-size: 16px;">Master of Science, Information Technology</div>
                <div style="color: #666; font-size: 14px;">University of Cincinnati | GPA - 4.0</div>
            </div>
        `,
        '{{skills}}': 'VMware vSphere, Nutanix AHV, Prism Central, Veeam, Rubrik, Cisco UCS, HPE ProLiant, Dell PowerEdge, AWS, Azure, Terraform, PowerShell, Active Directory, Splunk, Zabbix',
        '{{projects}}': '',
        '{{certifications}}': `
            <div style="margin-bottom: 16px;">
                <div style="font-weight: 600; font-size: 16px;">Microsoft Azure Administrator</div>
            </div>
            <div style="margin-bottom: 16px;">
                <div style="font-weight: 600; font-size: 16px;">Amazon Cloud Solution Architect Associate</div>
            </div>
            <div style="margin-bottom: 16px;">
                <div style="font-weight: 600; font-size: 16px;">NCP-MCI - Nutanix Certified Professional</div>
            </div>
        `,
        '{{publications}}': '',
    },
    // Resume 2: Site Reliability Engineer
    // Updated to match templates 165/166/167 structure (no summary, educations first)
    {
        '{{full_name}}': 'Sarah Johnson',
        '{{first_name}}': 'Sarah',
        '{{last_name}}': 'Johnson',
        '{{headline}}': 'Application Developer (Site Reliability Engineer)',
        '{{email}}': 'sarah.johnson@email.com',
        '{{phone}}': '(555) 987-6543',
        '{{linkedin}}': 'linkedin.com/in/sarahjohnson',
        '{{github}}': 'github.com/sarahjohnson',
        '{{website}}': '',
        '{{address}}': 'New York, NY',
        '{{experiences}}': `
            <div style="margin-bottom: 16px;">
                <div style="font-weight: 600; font-size: 16px;">Application Developer (Site Reliability Engineer)</div>
                <div style="color: #666; font-size: 14px;">Enterprise Solutions Corp, USA | Aug 2025 - Present</div>
                <ul style="font-size: 14px; margin-top: 4px; padding-left: 20px;">
                    <li>Built AI/ML-powered automation bot for Kubernetes operations using NLP to automate log analysis and troubleshooting</li>
                    <li>Led monitoring strategies for Container Services Kubernetes and AWS achieving 30% decrease in downtime using Dynatrace</li>
                    <li>Designed automated monitoring and incident management workflows using OpsGenie, AWS (SNS, Lambda, Python), reducing MTTR by 35%</li>
                    <li>Migrated monitoring infrastructure to Infrastructure-as-Code (Terraform), improving reliability by 25%</li>
                </ul>
            </div>
            <div style="margin-bottom: 16px;">
                <div style="font-weight: 600; font-size: 16px;">Associate Application Developer (Site Reliability Engineer)</div>
                <div style="color: #666; font-size: 14px;">Enterprise Solutions Corp, USA | Jul 2023 - Aug 2025</div>
                <ul style="font-size: 14px; margin-top: 4px; padding-left: 20px;">
                    <li>Led company-wide Disaster Recovery strategy for critical systems hosted across multiple cloud environments</li>
                    <li>Built monitoring tools for microservices on Datadog, Splunk, Dynatrace leading to 25% quicker issue detection</li>
                    <li>Developed automation scripts for CI/CD pipeline (Jenkins) and internal deployments in Python</li>
                    <li>Led SLO implementation initiative across 8 cloud-based services, achieving 99.5% uptime</li>
                    <li>Implemented microservices with Docker and Kubernetes, improved deployment efficiency</li>
                </ul>
            </div>
            <div style="margin-bottom: 16px;">
                <div style="font-weight: 600; font-size: 16px;">Application Developer Intern</div>
                <div style="color: #666; font-size: 14px;">Enterprise Solutions Corp, USA | Jun 2022 - Aug 2022</div>
                <ul style="font-size: 14px; margin-top: 4px; padding-left: 20px;">
                    <li>Led UI development integrating Splunk logs for client-centric views using JavaScript, Node.js, HTML, and CSS</li>
                    <li>Directed product management for CFO Team, creating Power BI/ServiceNow dashboards</li>
                </ul>
            </div>
            <div style="margin-bottom: 16px;">
                <div style="font-weight: 600; font-size: 16px;">Software Development Intern</div>
                <div style="color: #666; font-size: 14px;">Cloud Infrastructure Inc, USA | May 2021 - Aug 2021</div>
                <ul style="font-size: 14px; margin-top: 4px; padding-left: 20px;">
                    <li>Developed Python scripts for automated infrastructure provisioning and configuration management</li>
                    <li>Assisted in migrating legacy applications to containerized environments using Docker</li>
                    <li>Created monitoring dashboards using Grafana and Prometheus for cloud infrastructure metrics</li>
                </ul>
            </div>
            <div style="margin-bottom: 16px;">
                <div style="font-weight: 600; font-size: 16px;">Junior Software Developer</div>
                <div style="color: #666; font-size: 14px;">Tech Startup Solutions, USA | Jan 2021 - Apr 2021</div>
                <ul style="font-size: 14px; margin-top: 4px; padding-left: 20px;">
                    <li>Contributed to frontend development using React and JavaScript for web applications</li>
                    <li>Participated in agile development processes and daily stand-up meetings</li>
                    <li>Assisted in debugging and testing web applications across different browsers</li>
                </ul>
            </div>
            <div style="margin-bottom: 16px;">
                <div style="font-weight: 600; font-size: 16px;">IT Support Intern</div>
                <div style="color: #666; font-size: 14px;">University IT Department, USA | Sep 2020 - Dec 2020</div>
                <ul style="font-size: 14px; margin-top: 4px; padding-left: 20px;">
                    <li>Provided technical support for students and faculty with hardware and software issues</li>
                    <li>Maintained computer labs and ensured all systems were running efficiently</li>
                    <li>Created documentation for common troubleshooting procedures and user guides</li>
                </ul>
            </div>
        `,
        '{{educations}}': `
            <div style="margin-bottom: 16px;">
                <div style="font-weight: 600; font-size: 16px;">Master of Science in Computer Science | Computer Science</div>
                <div style="color: #666; font-size: 14px;">Stevens Institute of Technology, New Jersey | GPA: 3.70/4.0 | May 2023</div>
            </div>
            <div style="margin-bottom: 16px;">
                <div style="font-weight: 600; font-size: 16px;">Bachelor of Engineering | Electronics and Communication</div>
                <div style="color: #666; font-size: 14px;">Sri Krishna College of Engineering and Technology, India | GPA: 8.00/10.0 | June 2020</div>
            </div>
        `,
        '{{skills}}': 'Python, JavaScript, TypeScript, Java, Docker, Kubernetes, Terraform, Linux, Dynatrace, Splunk, Kibana, Datadog, Git, Postman, VSCode, Jenkins, Node.js, React, Angular JS, RESTful Services, HTML, CSS, Bootstrap, AWS Services, Docker, Open Stack, RDS, GCP',
        '{{projects}}': '',
        '{{certifications}}': `
            <div style="margin-bottom: 16px;">
                <div style="font-weight: 600; font-size: 16px;">AWS Certified Solutions Architect – Associate</div>
                <div style="color: #666; font-size: 14px;">Amazon Web Services | Mar 2024 - Mar 2027</div>
            </div>
            <div style="margin-bottom: 16px;">
                <div style="font-weight: 600; font-size: 16px;">Certified Kubernetes Administrator (CKA)</div>
                <div style="color: #666; font-size: 14px;">The Linux Foundation | Nov 2023 - Nov 2026</div>
            </div>
        `,
        '{{publications}}': '',
    },
    // Resume 3: Full Stack Developer
    // Updated to match templates 165/166/167 structure (no summary, educations first)
    {
        '{{full_name}}': 'Michael Chen',
        '{{first_name}}': 'Michael',
        '{{last_name}}': 'Chen',
        '{{headline}}': 'Full Stack Developer',
        '{{email}}': 'michael.chen@email.com',
        '{{phone}}': '(555) 456-7890',
        '{{linkedin}}': 'linkedin.com/in/michaelchen',
        '{{github}}': 'github.com/michaelchen',
        '{{website}}': 'github.com/michaelchen',
        '{{address}}': 'New York, New York, USA',
        '{{experiences}}': `
            <div style="margin-bottom: 16px;">
                <div style="font-weight: 600; font-size: 16px;">Fullstack Engineer | Financial Services LLC</div>
                <div style="color: #666; font-size: 14px;">January 2024 - Present</div>
                <ul style="font-size: 14px; margin-top: 4px; padding-left: 20px;">
                    <li>Built React-based dashboards with TypeScript for real-time data visualization, reducing manual reporting time by 65%</li>
                    <li>Developed Flask APIs integrated with PostgreSQL to automate client data aggregation workflows</li>
                    <li>Implemented CI/CD pipelines using Jenkins and Git, automating testing and deployment for 12+ microservices</li>
                    <li>Deployed containerized applications on Kubernetes with Docker, achieving 99.8% uptime</li>
                </ul>
            </div>
            <div style="margin-bottom: 16px;">
                <div style="font-weight: 600; font-size: 16px;">Fullstack Engineer | Tech Solutions Private Limited</div>
                <div style="color: #666; font-size: 14px;">July 2021 - July 2023</div>
                <ul style="font-size: 14px; margin-top: 4px; padding-left: 20px;">
                    <li>Designed and deployed full stack web applications using React frontend and Python Flask backend</li>
                    <li>Built RESTful APIs with secure OIDC authentication and role-based access control</li>
                    <li>Engineered automated data processing pipelines using Pandas, reducing manual data entry by 70%</li>
                    <li>Optimized PostgreSQL database queries and indexing strategies, improving query performance by 45%</li>
                </ul>
            </div>
            <div style="margin-bottom: 16px;">
                <div style="font-weight: 600; font-size: 16px;">Software Engineer | Tech Solutions Private Limited</div>
                <div style="color: #666; font-size: 14px;">February 2020 - June 2021</div>
                <ul style="font-size: 14px; margin-top: 4px; padding-left: 20px;">
                    <li>Developed JavaScript-based frontend components integrated with backend APIs</li>
                    <li>Implemented database migrations and schema optimizations in PostgreSQL</li>
                    <li>Built Node.js build tools and deployment scripts, streamlining development workflow</li>
                </ul>
            </div>
            <div style="margin-bottom: 16px;">
                <div style="font-weight: 600; font-size: 16px;">Junior Developer | Digital Solutions Corp</div>
                <div style="color: #666; font-size: 14px;">June 2019 - January 2020</div>
                <ul style="font-size: 14px; margin-top: 4px; padding-left: 20px;">
                    <li>Contributed to development of web applications using HTML, CSS, JavaScript, and jQuery</li>
                    <li>Assisted in API integration and testing using Postman and automated test scripts</li>
                    <li>Participated in code reviews and learned best practices for version control with Git</li>
                    <li>Supported database maintenance tasks and wrote SQL queries for data extraction and reporting</li>
                </ul>
            </div>
        `,
        '{{educations}}': `
            <div style="margin-bottom: 16px;">
                <div style="font-weight: 600; font-size: 16px;">University of Dayton, Ohio</div>
                <div style="color: #666; font-size: 14px;">M.S. Computer Science</div>
            </div>
        `,
        '{{skills}}': 'React, JavaScript, TypeScript, HTML/CSS, Python (Flask, Pandas), RESTful APIs, PostgreSQL, kdb+, Docker, Kubernetes, Jenkins, Git, AWS EC2, S3, Node/NPM, Shell scripting, Linux/Unix, OIDC, Kerberos',
        '{{projects}}': `
            <div style="margin-bottom: 16px;">
                <div style="font-weight: 600; font-size: 16px;">Client Coverage Automation Platform</div>
                <div style="font-size: 14px; margin-top: 4px;">Developed full stack application using React and Flask to automate banker client coverage workflows, reducing routine task time by 55%</div>
            </div>
            <div style="margin-bottom: 16px;">
                <div style="font-weight: 600; font-size: 16px;">Deal Pipeline Analytics Dashboard</div>
                <div style="font-size: 14px; margin-top: 4px;">Created React-based analytics dashboard with TypeScript to visualize deal pipeline metrics, enabling real-time tracking</div>
            </div>
        `,
        '{{certifications}}': `
            <div style="margin-bottom: 16px;">
                <div style="font-weight: 600; font-size: 16px;">AWS Certified Machine Learning - Specialty</div>
            </div>
            <div style="margin-bottom: 16px;">
                <div style="font-weight: 600; font-size: 16px;">Google Cloud Professional Machine Learning Engineer (In Progress)</div>
            </div>
            <div style="margin-bottom: 16px;">
                <div style="font-weight: 600; font-size: 16px;">Cisco Certified Network Associate (CCNA)</div>
            </div>
        `,
        '{{publications}}': '',
    },
];

// Index 0: John Smith — Infrastructure/Virtualization Administrator
// Index 1: Sarah Johnson — Site Reliability Engineer
// Index 2: Michael Chen — Full Stack Developer
export const sampleResumeContents: ResumeContent[] = [
    // 0 — John Smith
    {
        personal_info: {
            first_name: 'John',
            last_name: 'Smith',
            headline: 'Virtualization Administrator',
            email: 'john.smith@email.com',
            phone: '(555) 123-4567',
            linkedin: 'linkedin.com/in/johnsmith',
            github: 'github.com/johnsmith',
            website: '',
            address: 'Cincinnati, United States',
        },
        summary: 'Results-driven Virtualization Administrator with 8+ years of hands-on experience managing enterprise environments across VMware vSphere, Nutanix AHV, and Microsoft Azure. Skilled in deploying, configuring, and optimizing ESXi hosts, clusters, and virtual machines, as well as supporting Nutanix infrastructure using Prism Central/Prism Element and cluster lifecycle operations. Experienced in backup and recovery using Veeam and Rubrik, and in administering server platforms including Cisco UCS, HPE ProLiant, and Dell PowerEdge.',
        experiences: [
            {
                company: 'Tech Solutions Inc',
                role: 'Infrastructure Engineer',
                start_date: '2024-02',
                end_date: '',
                is_current: true,
                description:
                    '• Managed backup and recovery operations for 500+ virtual machines using Veeam Backup & Replication and Rubrik, achieving 99.99% recovery success rate\n• Deployed, configured, and maintained VMware vSphere environments (vSphere 6x/7.x/8.x), including vCenter Server, ESXi hosts, clusters, HA, DRS, and vMotion features\n• Administered ESXi hosts and virtual machines across multi-cluster setups, performing provisioning, patching, upgrades, and resource allocation\n• Monitored system performance, capacity, and availability using vRealize Operations and native tools\n• Administered Nutanix environments using Prism Central and Prism Element, monitoring cluster health, capacity trends, and performance',
            },
            {
                company: 'University Systems',
                role: 'Virtual Infrastructure Engineer',
                start_date: '2022-08',
                end_date: '2024-04',
                is_current: false,
                description:
                    '• Led troubleshooting and resolution of Veeam Backup & Replication issues, reducing backup job failure rate by 60%\n• Performed advanced troubleshooting on Cisco UCS environments integrated with VMware\n• Configured and managed Veeam and Rubrik solutions for enterprise-wide backup, replication, and disaster recovery testing\n• Used Nutanix Move to migrate virtual machines from VMware/legacy hosts to AHV with minimal downtime',
            },
            {
                company: 'Cloud Services Ltd',
                role: 'Senior Software Engineer',
                start_date: '2021-09',
                end_date: '2022-07',
                is_current: false,
                description:
                    '• Provided in-depth troubleshooting for Veeam backup failures, including VM snapshot creation/removal errors\n• Managed daily ESXi host and cluster administration, including performance tuning and capacity planning\n• Planned and executed patching cycles for RHEL/Ubuntu hosts, validated services post-patch',
            },
            {
                company: 'DataCenter Solutions',
                role: 'Systems Administrator',
                start_date: '2019-03',
                end_date: '2021-08',
                is_current: false,
                description:
                    '• Administered VMware ESXi 6.5/6.7 environments supporting 200+ virtual machines across production and development\n• Implemented automated backup solutions using Veeam, achieving 99.5% backup success rate\n• Managed Windows Server and Linux infrastructure, including Active Directory, DNS, and DHCP services\n• Performed hardware maintenance and upgrades on Dell PowerEdge and HPE ProLiant servers',
            },
        ],
        educations: [
            {
                institution: 'University of Cincinnati',
                degree: 'Master of Science',
                field_of_study: 'Information Technology',
                start_date: '',
                end_date: '',
                gpa: '4.0',
                description: '',
            },
        ],
        skills: [
            { name: 'VMware vSphere', category: 'Virtualization' },
            { name: 'Nutanix AHV', category: 'Virtualization' },
            { name: 'Prism Central', category: 'Virtualization' },
            { name: 'Veeam', category: 'Backup & Recovery' },
            { name: 'Rubrik', category: 'Backup & Recovery' },
            { name: 'Cisco UCS', category: 'Hardware' },
            { name: 'HPE ProLiant', category: 'Hardware' },
            { name: 'Dell PowerEdge', category: 'Hardware' },
            { name: 'AWS', category: 'Cloud' },
            { name: 'Azure', category: 'Cloud' },
            { name: 'Terraform', category: 'Tools & Automation' },
            { name: 'PowerShell', category: 'Tools & Automation' },
            { name: 'Active Directory', category: 'Tools & Automation' },
            { name: 'Splunk', category: 'Tools & Automation' },
            { name: 'Zabbix', category: 'Tools & Automation' },
        ],
        projects: [],
        certifications: [
            {
                name: 'Microsoft Azure Administrator',
                issuer: '',
                issue_date: '',
                expiry_date: '',
                credential_id: '',
                credential_url: '',
            },
            {
                name: 'Amazon Cloud Solution Architect Associate',
                issuer: '',
                issue_date: '',
                expiry_date: '',
                credential_id: '',
                credential_url: '',
            },
            {
                name: 'NCP-MCI - Nutanix Certified Professional',
                issuer: '',
                issue_date: '',
                expiry_date: '',
                credential_id: '',
                credential_url: '',
            },
        ],
        publications: [],
    },

    // 1 — Sarah Johnson
    {
        personal_info: {
            first_name: 'Sarah',
            last_name: 'Johnson',
            headline: 'Application Developer (Site Reliability Engineer)',
            email: 'sarah.johnson@email.com',
            phone: '(555) 987-6543',
            linkedin: 'linkedin.com/in/sarahjohnson',
            github: 'github.com/sarahjohnson',
            website: '',
            address: 'New York, NY',
        },
        experiences: [
            {
                company: 'Enterprise Solutions Corp',
                role: 'Application Developer (Site Reliability Engineer)',
                start_date: '2025-08',
                end_date: '',
                is_current: true,
                description:
                    '• Built AI/ML-powered automation bot for Kubernetes operations using NLP to automate log analysis and troubleshooting\n• Led monitoring strategies for Container Services Kubernetes and AWS achieving 30% decrease in downtime using Dynatrace\n• Designed automated monitoring and incident management workflows using OpsGenie, AWS (SNS, Lambda, Python), reducing MTTR by 35%\n• Migrated monitoring infrastructure to Infrastructure-as-Code (Terraform), improving reliability by 25%',
            },
            {
                company: 'Enterprise Solutions Corp',
                role: 'Associate Application Developer (Site Reliability Engineer)',
                start_date: '2023-07',
                end_date: '2025-08',
                is_current: false,
                description:
                    '• Led company-wide Disaster Recovery strategy for critical systems hosted across multiple cloud environments\n• Built monitoring tools for microservices on Datadog, Splunk, Dynatrace leading to 25% quicker issue detection\n• Developed automation scripts for CI/CD pipeline (Jenkins) and internal deployments in Python\n• Led SLO implementation initiative across 8 cloud-based services, achieving 99.5% uptime\n• Implemented microservices with Docker and Kubernetes, improved deployment efficiency',
            },
            {
                company: 'Enterprise Solutions Corp',
                role: 'Application Developer Intern',
                start_date: '2022-06',
                end_date: '2022-08',
                is_current: false,
                description:
                    '• Led UI development integrating Splunk logs for client-centric views using JavaScript, Node.js, HTML, and CSS\n• Directed product management for CFO Team, creating Power BI/ServiceNow dashboards',
            },
            {
                company: 'Cloud Infrastructure Inc',
                role: 'Software Development Intern',
                start_date: '2021-05',
                end_date: '2021-08',
                is_current: false,
                description:
                    '• Developed Python scripts for automated infrastructure provisioning and configuration management\n• Assisted in migrating legacy applications to containerized environments using Docker\n• Created monitoring dashboards using Grafana and Prometheus for cloud infrastructure metrics',
            },
            {
                company: 'Tech Startup Solutions',
                role: 'Junior Software Developer',
                start_date: '2021-01',
                end_date: '2021-04',
                is_current: false,
                description:
                    '• Contributed to frontend development using React and JavaScript for web applications\n• Participated in agile development processes and daily stand-up meetings\n• Assisted in debugging and testing web applications across different browsers',
            },
            {
                company: 'University IT Department',
                role: 'IT Support Intern',
                start_date: '2020-09',
                end_date: '2020-12',
                is_current: false,
                description:
                    '• Provided technical support for students and faculty with hardware and software issues\n• Maintained computer labs and ensured all systems were running efficiently\n• Created documentation for common troubleshooting procedures and user guides',
            },
        ],
        educations: [
            {
                institution: 'Stevens Institute of Technology',
                degree: 'Master of Science',
                field_of_study: 'Computer Science',
                start_date: '',
                end_date: '2023-05',
                gpa: '3.70/4.0',
                description: '',
            },
            {
                institution: 'Sri Krishna College of Engineering and Technology',
                degree: 'Bachelor of Engineering',
                field_of_study: 'Electronics and Communication',
                start_date: '',
                end_date: '2020-06',
                gpa: '8.00/10.0',
                description: '',
            },
        ],
        skills: [
            { name: 'Python', category: 'Languages' },
            { name: 'JavaScript', category: 'Languages' },
            { name: 'TypeScript', category: 'Languages' },
            { name: 'Java', category: 'Languages' },
            { name: 'Docker', category: 'Infrastructure' },
            { name: 'Kubernetes', category: 'Infrastructure' },
            { name: 'Terraform', category: 'Infrastructure' },
            { name: 'Linux', category: 'Infrastructure' },
            { name: 'Dynatrace', category: 'Monitoring' },
            { name: 'Splunk', category: 'Monitoring' },
            { name: 'Kibana', category: 'Monitoring' },
            { name: 'Datadog', category: 'Monitoring' },
            { name: 'Git', category: 'Tools' },
            { name: 'Jenkins', category: 'Tools' },
            { name: 'Node.js', category: 'Web Technologies' },
            { name: 'React', category: 'Web Technologies' },
            { name: 'Angular JS', category: 'Web Technologies' },
            { name: 'RESTful Services', category: 'Web Technologies' },
            { name: 'HTML', category: 'Web Technologies' },
            { name: 'CSS', category: 'Web Technologies' },
            { name: 'Bootstrap', category: 'Web Technologies' },
            { name: 'AWS Services', category: 'Cloud' },
            { name: 'Open Stack', category: 'Cloud' },
            { name: 'RDS', category: 'Cloud' },
            { name: 'GCP', category: 'Cloud' },
        ],
        projects: [],
        certifications: [
            {
                name: 'AWS Certified Solutions Architect – Associate',
                issuer: 'Amazon Web Services',
                issue_date: '2024-03',
                expiry_date: '2027-03',
                credential_id: '',
                credential_url: '',
            },
            {
                name: 'Certified Kubernetes Administrator (CKA)',
                issuer: 'The Linux Foundation',
                issue_date: '2023-11',
                expiry_date: '2026-11',
                credential_id: '',
                credential_url: '',
            },
        ],
        publications: [],
    },

    // 2 — Michael Chen
    {
        summary: 'Full Stack Developer with 5+ years of experience building scalable web applications using React, TypeScript, Python, and Flask. Proven track record of delivering high-performance systems with clean code and modern DevOps practices.',
        personal_info: {
            first_name: 'Michael',
            last_name: 'Chen',
            headline: 'Full Stack Developer',
            email: 'michael.chen@email.com',
            phone: '(555) 456-7890',
            linkedin: 'linkedin.com/in/michaelchen',
            github: 'github.com/michaelchen',
            website: 'github.com/michaelchen',
            address: 'New York, New York, USA',
        },
        experiences: [
            {
                company: 'Financial Services LLC',
                role: 'Fullstack Engineer',
                start_date: '2024-01',
                end_date: '',
                is_current: true,
                description:
                    '• Built React-based dashboards with TypeScript for real-time data visualization, reducing manual reporting time by 65%\n• Developed Flask APIs integrated with PostgreSQL to automate client data aggregation workflows\n• Implemented CI/CD pipelines using Jenkins and Git, automating testing and deployment for 12+ microservices\n• Deployed containerized applications on Kubernetes with Docker, achieving 99.8% uptime',
            },
            {
                company: 'Tech Solutions Private Limited',
                role: 'Fullstack Engineer',
                start_date: '2021-07',
                end_date: '2023-07',
                is_current: false,
                description:
                    '• Designed and deployed full stack web applications using React frontend and Python Flask backend\n• Built RESTful APIs with secure OIDC authentication and role-based access control\n• Engineered automated data processing pipelines using Pandas, reducing manual data entry by 70%\n• Optimized PostgreSQL database queries and indexing strategies, improving query performance by 45%',
            },
            {
                company: 'Tech Solutions Private Limited',
                role: 'Software Engineer',
                start_date: '2020-02',
                end_date: '2021-06',
                is_current: false,
                description:
                    '• Developed JavaScript-based frontend components integrated with backend APIs\n• Implemented database migrations and schema optimizations in PostgreSQL\n• Built Node.js build tools and deployment scripts, streamlining development workflow',
            },
            {
                company: 'Digital Solutions Corp',
                role: 'Junior Developer',
                start_date: '2019-06',
                end_date: '2020-01',
                is_current: false,
                description:
                    '• Contributed to development of web applications using HTML, CSS, JavaScript, and jQuery\n• Assisted in API integration and testing using Postman and automated test scripts\n• Participated in code reviews and learned best practices for version control with Git\n• Supported database maintenance tasks and wrote SQL queries for data extraction and reporting',
            },
        ],
        educations: [
            {
                institution: 'University of Dayton',
                location: 'Ohio',
                degree: 'M.S.',
                field_of_study: 'Computer Science',
                start_date: '',
                end_date: '',
                description: '',
            },
        ],
        skills: [
            { name: 'React', category: 'Frontend' },
            { name: 'JavaScript', category: 'Frontend' },
            { name: 'TypeScript', category: 'Frontend' },
            { name: 'HTML/CSS', category: 'Frontend' },
            { name: 'Python', category: 'Backend' },
            { name: 'Flask', category: 'Backend' },
            { name: 'Pandas', category: 'Backend' },
            { name: 'RESTful APIs', category: 'Backend' },
            { name: 'PostgreSQL', category: 'Database' },
            { name: 'kdb+', category: 'Database' },
            { name: 'Docker', category: 'DevOps & Cloud' },
            { name: 'Kubernetes', category: 'DevOps & Cloud' },
            { name: 'AWS EC2', category: 'DevOps & Cloud' },
            { name: 'S3', category: 'DevOps & Cloud' },
            { name: 'Jenkins', category: 'Tools & Infrastructure' },
            { name: 'Git', category: 'Tools & Infrastructure' },
            { name: 'Node/NPM', category: 'Tools & Infrastructure' },
            { name: 'Shell scripting', category: 'Tools & Infrastructure' },
            { name: 'Linux/Unix', category: 'Tools & Infrastructure' },
            { name: 'OIDC', category: 'Tools & Infrastructure' },
            { name: 'Kerberos', category: 'Tools & Infrastructure' },
        ],
        projects: [
            {
                name: 'Client Coverage Automation Platform',
                description:
                    'Developed full stack application using React and Flask to automate banker client coverage workflows, reducing routine task time by 55%',
                url: '',
                start_date: '',
                end_date: '',
            },
            {
                name: 'Deal Pipeline Analytics Dashboard',
                description:
                    'Created React-based analytics dashboard with TypeScript to visualize deal pipeline metrics, enabling real-time tracking',
                url: '',
                start_date: '',
                end_date: '',
            },
        ],
        certifications: [
            {
                name: 'AWS Certified Machine Learning - Specialty',
                issuer: '',
                issue_date: '',
                expiry_date: '',
                credential_id: '',
                credential_url: '',
            },
            {
                name: 'Google Cloud Professional Machine Learning Engineer (In Progress)',
                issuer: '',
                issue_date: '',
                expiry_date: '',
                credential_id: '',
                credential_url: '',
            },
            {
                name: 'Cisco Certified Network Associate (CCNA)',
                issuer: '',
                issue_date: '',
                expiry_date: '',
                credential_id: '',
                credential_url: '',
            },
        ],
        publications: [
            {
                title: 'Review on Latest Trends in Development of Remotely Operated Marine Robots',
                publisher: 'ICBNA 2022',
                publication_date: '2022',
                url: '',
                description: '',
            },
        ],
    },

    // 3 — Olivia Bennett (template 201 — Executive Elegance)
    // Section order: summary → experiences → educations → skills → certifications → projects → publications
    {
        personal_info: {
            first_name: 'Olivia',
            last_name: 'Bennett',
            headline: 'Head of Customer Service',
            email: 'olivia.bennett@email.com',
            phone: '+61 412 683 947',
            linkedin: 'linkedin.com/in/olivia-bennett',
            github: '',
            website: '',
            address: 'Sydney, Australia',
        },
        summary: 'Customer service leader with over 16 years of experience building high-performing support functions across retail, telecom, financial services, and digital service environments. Brings strong expertise in service operations, team leadership, customer journey improvement, and quality management across multi-site and omnichannel teams. Known for driving measurable gains in customer satisfaction, first-contact resolution, and workforce efficiency through process redesign, coaching frameworks, and service analytics.',
        experiences: [
            {
                company: 'BrightWave Mobile',
                role: 'Head of Customer Service',
                start_date: '2020-01',
                end_date: '',
                is_current: true,
                description:
                    '• Directed customer service operations across phone, email, live chat, and social channels, supporting over 1.2 million customers annually.\n• Led a team of 6 managers and 145 service professionals, improving CSAT from 84% to 92% within two years.\n• Drove service transformation initiatives, including workforce planning, QA redesign, and knowledge base optimisation, reducing average handling time by 18%.\n• Partnered with product and operations leaders to improve escalation management and complaint resolution, strengthening retention in key customer segments.',
            },
            {
                company: 'Southern Lane Retail Group',
                role: 'Customer Service Director',
                start_date: '2016-01',
                end_date: '2020-01',
                is_current: false,
                description:
                    '• Oversaw customer contact centre and in-store service support functions across Australia, maintaining service consistency during a major omnichannel expansion.\n• Scaled performance management and training programs that increased first-contact resolution and reduced repeat contacts across core service queues.\n• Introduced service dashboards and root-cause analysis routines, enabling faster decisions on staffing, service recovery, and policy improvements.',
            },
            {
                company: 'Pacific Utility Services',
                role: 'Senior Customer Experience Manager',
                start_date: '2012-01',
                end_date: '2016-01',
                is_current: false,
                description:
                    '• Managed frontline and back-office customer service teams handling billing, account enquiries, and complaint cases for customers.\n• Improved service level performance through scheduling changes, coaching standards, and revised workflows across high-volume periods.\n• Worked closely with compliance and operations teams to strengthen complaint handling practices and improve audit readiness.',
            },
            {
                company: 'Eastshore Financial Services',
                role: 'Customer Service Manager',
                start_date: '2008-01',
                end_date: '2012-01',
                is_current: false,
                description:
                    '• Led a team of advisors delivering phone-based customer support, account servicing, and issue resolution for consumer banking products.\n• Optimised onboarding and call quality processes, supporting stronger service consistency and improved new starter ramp-up times.\n• Coordinated daily roster coverage and assisted with workload balancing during high-volume service periods.',
            },
        ],
        educations: [
            {
                institution: 'Macquarie University',
                degree: 'Master of Business Administration',
                field_of_study: '',
                start_date: '2014',
                end_date: '2016',
                gpa: '',
                description: 'Sydney, Australia',
            },
            {
                institution: 'RMIT University',
                degree: 'Graduate Certificate in Leadership and Management',
                field_of_study: '',
                start_date: '2012',
                end_date: '2013',
                gpa: '',
                description: 'Melbourne, Australia',
            },
            {
                institution: 'TAFE NSW',
                degree: 'Advanced Diploma of Customer Engagement',
                field_of_study: '',
                start_date: '2009',
                end_date: '2010',
                gpa: '',
                description: 'Sydney, Australia',
            },
            {
                institution: 'University of Technology Sydney',
                degree: 'Bachelor of Business',
                field_of_study: '',
                start_date: '2004',
                end_date: '2007',
                gpa: '',
                description: 'Sydney, Australia',
            },
        ],
        skills: [
            { name: 'Customer Service Operations', category: 'Core Competencies' },
            { name: 'Contact Centre Leadership', category: 'Core Competencies' },
            { name: 'Workforce Planning', category: 'Core Competencies' },
            { name: 'Customer Journey Management', category: 'Core Competencies' },
            { name: 'Quality Assurance', category: 'Operations' },
            { name: 'Complaint Resolution', category: 'Operations' },
            { name: 'Performance Coaching', category: 'Operations' },
            { name: 'Service Process Optimisation', category: 'Operations' },
            { name: 'Stakeholder Management', category: 'Leadership' },
            { name: 'Change Management', category: 'Leadership' },
            { name: 'Service Analytics', category: 'Leadership' },
            { name: 'Team Development', category: 'Leadership' },
        ],
        certifications: [
            { name: 'Certified Customer Experience Professional (CCXP)', issuer: '', issue_date: '', expiry_date: '', credential_id: '', credential_url: '' },
            { name: 'Customer Journey Mapping Certification', issuer: '', issue_date: '', expiry_date: '', credential_id: '', credential_url: '' },
            { name: 'ITIL 4 Foundation', issuer: '', issue_date: '', expiry_date: '', credential_id: '', credential_url: '' },
            { name: 'Advanced Certificate in Service Operations', issuer: '', issue_date: '', expiry_date: '', credential_id: '', credential_url: '' },
            { name: 'Diploma of Leadership and Management', issuer: '', issue_date: '', expiry_date: '', credential_id: '', credential_url: '' },
            { name: 'Prosci Change Management Certification', issuer: '', issue_date: '', expiry_date: '', credential_id: '', credential_url: '' },
            { name: 'Lean Six Sigma Green Belt', issuer: '', issue_date: '', expiry_date: '', credential_id: '', credential_url: '' },
            { name: 'Certified Contact Centre Manager', issuer: '', issue_date: '', expiry_date: '', credential_id: '', credential_url: '' },
        ],
        projects: [],
        publications: [],
    },

    // 4 — Sara Johnson (template 204 — Charlotte)
    // Section order: summary → experiences → educations → skills → projects → certifications → publications
    {
        personal_info: {
            first_name: 'Sara',
            last_name: 'Johnson',
            headline: 'Application Developer (Site Reliability Engineer)',
            email: 'sara.johnson@email.com',
            phone: '(555) 987-6543',
            linkedin: 'linkedin.com/in/sarajohnson',
            github: 'github.com/sarajohnson',
            website: '',
            address: 'New York, NY',
        },
        summary: 'Driven and innovative Site Reliability Engineer with robust experience in automated monitoring, disaster recovery, and high-availability infrastructure. Recognized for strong analytical skills and improving deployment efficiency, maintaining stringent SLA compliance for crucial applications.',
        experiences: [
            {
                company: 'ADP',
                role: 'Application Developer (Site Reliability Engineer)',
                start_date: '2025-08',
                end_date: '',
                is_current: true,
                description:
                    '• Built AI/ML-powered automation bot for Kubernetes operations using NLP to automate log analysis and troubleshooting\n• Led monitoring strategies for Container Services Kubernetes and AWS achieving 30% decrease in downtime using Dynatrace\n• Designed automated monitoring and incident management workflows using OpsGenie, AWS (SNS, Lambda, Python), reducing MTTR by 35%',
            },
            {
                company: 'ADP',
                role: 'Associate Application Developer (Site Reliability Engineer)',
                start_date: '2023-07',
                end_date: '2025-08',
                is_current: false,
                description:
                    '• Led company-wide Disaster Recovery strategy for critical systems hosted across multiple cloud environments\n• Built monitoring tools for microservices on Datadog, Splunk, Dynatrace leading to 25% quicker issue detection\n• Developed automation scripts for CI/CD pipeline (Jenkins) and internal deployments in Python',
            },
            {
                company: 'ADP',
                role: 'Application Developer Intern',
                start_date: '2022-06',
                end_date: '2022-08',
                is_current: false,
                description:
                    '• Led UI development integrating Splunk logs for client-centric views using JavaScript, Node.js, HTML, and CSS\n• Directed product management for CFO Team, creating Power BI/ServiceNow dashboards\n• Participated in agile development processes and code review sessions',
            },
            {
                company: 'Cloud Infrastructure Inc',
                role: 'Software Development Intern',
                start_date: '2021-05',
                end_date: '2021-08',
                is_current: false,
                description:
                    '• Developed Python scripts for automated infrastructure provisioning and configuration management\n• Assisted in migrating legacy applications to containerized environments using Docker\n• Created monitoring dashboards using Grafana and Prometheus for cloud infrastructure metrics',
            },
        ],
        educations: [
            {
                institution: 'Stevens Institute of Technology',
                degree: 'Master of Science',
                field_of_study: 'Computer Science',
                start_date: '',
                end_date: '2023-05',
                gpa: '3.70/4.0',
                description: 'New Jersey',
            },
            {
                institution: 'Sri Krishna College of Engineering and Technology',
                degree: 'Bachelor of Engineering',
                field_of_study: 'Electronics and Communication',
                start_date: '',
                end_date: '2020-06',
                gpa: '8.00/10.0',
                description: 'India',
            },
        ],
        skills: [
            { name: 'Python', category: 'Languages' },
            { name: 'JavaScript', category: 'Languages' },
            { name: 'TypeScript', category: 'Languages' },
            { name: 'Java', category: 'Languages' },
            { name: 'Docker', category: 'DevOps & Infrastructure' },
            { name: 'Kubernetes', category: 'DevOps & Infrastructure' },
            { name: 'Terraform', category: 'DevOps & Infrastructure' },
            { name: 'Linux', category: 'DevOps & Infrastructure' },
            { name: 'Jenkins', category: 'DevOps & Infrastructure' },
            { name: 'Dynatrace', category: 'Monitoring' },
            { name: 'Splunk', category: 'Monitoring' },
            { name: 'Kibana', category: 'Monitoring' },
            { name: 'Datadog', category: 'Monitoring' },
            { name: 'React', category: 'Frontend' },
            { name: 'Node.js', category: 'Frontend' },
            { name: 'Angular JS', category: 'Frontend' },
            { name: 'HTML', category: 'Frontend' },
            { name: 'CSS', category: 'Frontend' },
            { name: 'AWS Services', category: 'Cloud' },
            { name: 'GCP', category: 'Cloud' },
            { name: 'Git', category: 'Tools' },
        ],
        projects: [],
        certifications: [
            {
                name: 'AWS Certified Solutions Architect – Associate',
                issuer: 'Amazon Web Services',
                issue_date: '2024-03',
                expiry_date: '2027-03',
                credential_id: '',
                credential_url: '',
            },
            {
                name: 'Certified Kubernetes Administrator (CKA)',
                issuer: 'The Linux Foundation',
                issue_date: '2023-11',
                expiry_date: '2026-11',
                credential_id: '',
                credential_url: '',
            },
        ],
        publications: [],
    },
];
