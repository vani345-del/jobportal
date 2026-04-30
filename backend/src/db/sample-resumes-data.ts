/**
 * Sample resume data for template previews
 * Based on real resume formats with anonymized data
 */

export const sampleResumesData: Record<string, string>[] = [
    // Resume 1: Infrastructure/Virtualization Administrator (3 pages)
    // Updated to match templates 165/166/167 structure (no summary, educations first)
    {
        '{{full_name}}': 'John Smith',
        '{{first_name}}': 'John',
        '{{last_name}}': 'Smith',
        '{{headline}}': 'Virtualization Administrator',
        '{{email}}': 'john.smith@email.com',
        '{{phone}}': '(555) 123-4567',
        '{{linkedin}}': 'linkedin.com/in/johnsmith',
        '{{website}}': '',
        '{{address}}': 'Cincinnati, United States',
        '{{experiences}}': `
            <div class="experience-item">
                <div class="experience-header">
                    <strong>Infrastructure Engineer</strong>
                    <span class="experience-dates">02/2024 - Present</span>
                </div>
                <span class="company">Tech Solutions Inc | United States</span>
                <div class="experience-description">
                    <ul>
                        <li>Managed backup and recovery operations for 500+ virtual machines using Veeam Backup & Replication and Rubrik, achieving 99.99% recovery success rate</li>
                        <li>Deployed, configured, and maintained VMware vSphere environments (vSphere 6x/7.x/8.x), including vCenter Server, ESXi hosts, clusters, HA, DRS, and vMotion features</li>
                        <li>Administered ESXi hosts and virtual machines across multi-cluster setups, performing provisioning, patching, upgrades, and resource allocation</li>
                        <li>Monitored system performance, capacity, and availability using vRealize Operations and native tools</li>
                        <li>Administered Nutanix environments using Prism Central and Prism Element, monitoring cluster health, capacity trends, and performance</li>
                    </ul>
                </div>
            </div>
            <div class="experience-item">
                <div class="experience-header">
                    <strong>Virtual Infrastructure Engineer</strong>
                    <span class="experience-dates">08/2022 - 04/2024</span>
                </div>
                <span class="company">University Systems | Cincinnati, United States</span>
                <div class="experience-description">
                    <ul>
                        <li>Led troubleshooting and resolution of Veeam Backup & Replication issues, reducing backup job failure rate by 60%</li>
                        <li>Performed advanced troubleshooting on Cisco UCS environments integrated with VMware</li>
                        <li>Configured and managed Veeam and Rubrik solutions for enterprise-wide backup, replication, and disaster recovery testing</li>
                        <li>Used Nutanix Move to migrate virtual machines from VMware/legacy hosts to AHV with minimal downtime</li>
                    </ul>
                </div>
            </div>
            <div class="experience-item">
                <div class="experience-header">
                    <strong>Senior Software Engineer</strong>
                    <span class="experience-dates">09/2021 - 07/2022</span>
                </div>
                <span class="company">Cloud Services Ltd | Pune, India</span>
                <div class="experience-description">
                    <ul>
                        <li>Provided in-depth troubleshooting for Veeam backup failures, including VM snapshot creation/removal errors</li>
                        <li>Managed daily ESXi host and cluster administration, including performance tuning and capacity planning</li>
                        <li>Planned and executed patching cycles for RHEL/Ubuntu hosts, validated services post-patch</li>
                    </ul>
                </div>
            </div>
            <div class="experience-item">
                <div class="experience-header">
                    <strong>Systems Administrator</strong>
                    <span class="experience-dates">03/2019 - 08/2021</span>
                </div>
                <span class="company">DataCenter Solutions | Mumbai, India</span>
                <div class="experience-description">
                    <ul>
                        <li>Administered VMware ESXi 6.5/6.7 environments supporting 200+ virtual machines across production and development</li>
                        <li>Implemented automated backup solutions using Veeam, achieving 99.5% backup success rate</li>
                        <li>Managed Windows Server and Linux infrastructure, including Active Directory, DNS, and DHCP services</li>
                    </ul>
                </div>
            </div>
        `,
        '{{educations}}': `
            <div class="education-item">
                <div class="education-header">
                    <strong>Master of Science, Information Technology</strong>
                    <span class="education-dates">2023</span>
                </div>
                <span class="institution">University of Cincinnati | GPA - 4.0</span>
            </div>
        `,
        '{{skills}}': 'VMware vSphere, Nutanix AHV, Prism Central, Veeam, Rubrik, Cisco UCS, HPE ProLiant, Dell PowerEdge, AWS, Azure, Terraform, PowerShell, Active Directory, Splunk, Zabbix',
        '{{projects}}': '',
        '{{certifications}}': `
            <div class="certification-item"><strong>Microsoft Azure Administrator</strong></div>
            <div class="certification-item"><strong>Amazon Cloud Solution Architect Associate</strong></div>
            <div class="certification-item"><strong>NCP-MCI - Nutanix Certified Professional</strong></div>
        `,
        '{{publications}}': '',
    },
    // Resume 2: Site Reliability Engineer (1 page)
    // Updated to match templates 165/166/167 structure (no summary, educations first)
    {
        '{{full_name}}': 'Sarah Johnson',
        '{{first_name}}': 'Sarah',
        '{{last_name}}': 'Johnson',
        '{{headline}}': 'Application Developer (Site Reliability Engineer)',
        '{{email}}': 'sarah.johnson@email.com',
        '{{phone}}': '(555) 987-6543',
        '{{linkedin}}': 'linkedin.com/in/sarahjohnson',
        '{{website}}': '',
        '{{address}}': 'New York, NY',
        '{{experiences}}': `
            <div class="experience-item">
                <div class="experience-header">
                    <strong>Application Developer (Site Reliability Engineer)</strong>
                    <span class="experience-dates">Aug 2025 - Present</span>
                </div>
                <span class="company">Enterprise Solutions Corp, USA</span>
                <div class="experience-description">
                    <ul>
                        <li>Built AI/ML-powered automation bot for Kubernetes operations using NLP to automate log analysis and troubleshooting</li>
                        <li>Led monitoring strategies for Container Services Kubernetes and AWS achieving 30% decrease in downtime using Dynatrace</li>
                        <li>Designed automated monitoring and incident management workflows using OpsGenie, AWS (SNS, Lambda, Python), reducing MTTR by 35%</li>
                    </ul>
                </div>
            </div>
            <div class="experience-item">
                <div class="experience-header">
                    <strong>Associate Application Developer (Site Reliability Engineer)</strong>
                    <span class="experience-dates">Jul 2023 - Aug 2025</span>
                </div>
                <span class="company">Enterprise Solutions Corp, USA</span>
                <div class="experience-description">
                    <ul>
                        <li>Led company-wide Disaster Recovery strategy for critical systems hosted across multiple cloud environments</li>
                        <li>Built monitoring tools for microservices on Datadog, Splunk, Dynatrace leading to 25% quicker issue detection</li>
                        <li>Developed automation scripts for CI/CD pipeline (Jenkins) and internal deployments in Python</li>
                    </ul>
                </div>
            </div>
            <div class="experience-item">
                <div class="experience-header">
                    <strong>Application Developer Intern</strong>
                    <span class="experience-dates">Jun 2022 - Aug 2022</span>
                </div>
                <span class="company">Enterprise Solutions Corp, USA</span>
                <div class="experience-description">
                    <ul>
                        <li>Led UI development integrating Splunk logs for client-centric views using JavaScript, Node.js, HTML, and CSS</li>
                        <li>Directed product management for CFO Team, creating Power BI/ServiceNow dashboards</li>
                        <li>Participated in agile development processes and code review sessions</li>
                    </ul>
                </div>
            </div>
            <div class="experience-item">
                <div class="experience-header">
                    <strong>Software Development Intern</strong>
                    <span class="experience-dates">May 2021 - Aug 2021</span>
                </div>
                <span class="company">Cloud Infrastructure Inc, USA</span>
                <div class="experience-description">
                    <ul>
                        <li>Developed Python scripts for automated infrastructure provisioning and configuration management</li>
                        <li>Assisted in migrating legacy applications to containerized environments using Docker</li>
                        <li>Created monitoring dashboards using Grafana and Prometheus for cloud infrastructure metrics</li>
                    </ul>
                </div>
            </div>
            <div class="experience-item">
                <div class="experience-header">
                    <strong>Junior Software Developer</strong>
                    <span class="experience-dates">Jan 2021 - Apr 2021</span>
                </div>
                <span class="company">Tech Startup Solutions, USA</span>
                <div class="experience-description">
                    <ul>
                        <li>Contributed to frontend development using React and JavaScript for web applications</li>
                        <li>Participated in agile development processes and daily stand-up meetings</li>
                        <li>Assisted in debugging and testing web applications across different browsers</li>
                    </ul>
                </div>
            </div>
            <div class="experience-item">
                <div class="experience-header">
                    <strong>IT Support Intern</strong>
                    <span class="experience-dates">Sep 2020 - Dec 2020</span>
                </div>
                <span class="company">University IT Department, USA</span>
                <div class="experience-description">
                    <ul>
                        <li>Provided technical support for students and faculty with hardware and software issues</li>
                        <li>Maintained computer labs and ensured all systems were running efficiently</li>
                        <li>Created documentation for common troubleshooting procedures and user guides</li>
                    </ul>
                </div>
            </div>
        `,
        '{{educations}}': `
            <div class="education-item">
                <div class="education-header">
                    <strong>Master of Science in Computer Science</strong>
                    <span class="education-dates">May 2023</span>
                </div>
                <span class="institution">Stevens Institute of Technology, New Jersey | GPA: 3.70/4.0</span>
            </div>
            <div class="education-item">
                <div class="education-header">
                    <strong>Bachelor of Engineering in Electronics and Communication</strong>
                    <span class="education-dates">June 2020</span>
                </div>
                <span class="institution">Sri Krishna College of Engineering and Technology, India | GPA: 8.00/10.0</span>
            </div>
        `,
        '{{skills}}': 'Python, JavaScript, TypeScript, Java, Docker, Kubernetes, Terraform, Linux, Dynatrace, Splunk, Kibana, Datadog, Git, Postman, VSCode, Jenkins, Node.js, React, Angular JS, RESTful Services, HTML, CSS, Bootstrap, AWS Services, Docker, Open Stack, RDS, GCP',
        '{{projects}}': '',
        '{{certifications}}': `
            <div class="certification-item"><strong>AWS Certified Solutions Architect – Associate</strong> | Amazon Web Services | Mar 2024 - Mar 2027</div>
            <div class="certification-item"><strong>Certified Kubernetes Administrator (CKA)</strong> | The Linux Foundation | Nov 2023 - Nov 2026</div>
        `,
        '{{publications}}': '',
    },
    // Resume 3: Full Stack Developer (2 pages)
    // Updated to match templates 165/166/167 structure (no summary, educations first)
    {
        '{{full_name}}': 'Michael Chen',
        '{{first_name}}': 'Michael',
        '{{last_name}}': 'Chen',
        '{{headline}}': 'Full Stack Developer',
        '{{email}}': 'michael.chen@email.com',
        '{{phone}}': '(555) 456-7890',
        '{{linkedin}}': 'linkedin.com/in/michaelchen',
        '{{website}}': 'github.com/michaelchen',
        '{{address}}': 'New York, New York, USA',
        '{{experiences}}': `
            <div class="experience-item">
                <div class="experience-header">
                    <strong>Fullstack Engineer</strong>
                    <span class="experience-dates">January 2024 - Present</span>
                </div>
                <span class="company">Financial Services LLC</span>
                <div class="experience-description">
                    <ul>
                        <li>Built React-based dashboards with TypeScript for real-time data visualization, reducing manual reporting time by 65%</li>
                        <li>Developed Flask APIs integrated with PostgreSQL to automate client data aggregation workflows</li>
                        <li>Implemented CI/CD pipelines using Jenkins and Git, automating testing and deployment for 12+ microservices</li>
                        <li>Deployed containerized applications on Kubernetes with Docker, achieving 99.8% uptime</li>
                    </ul>
                </div>
            </div>
            <div class="experience-item">
                <div class="experience-header">
                    <strong>Fullstack Engineer</strong>
                    <span class="experience-dates">July 2021 - July 2023</span>
                </div>
                <span class="company">Tech Solutions Private Limited</span>
                <div class="experience-description">
                    <ul>
                        <li>Designed and deployed full stack web applications using React frontend and Python Flask backend</li>
                        <li>Built RESTful APIs with secure OIDC authentication and role-based access control</li>
                        <li>Engineered automated data processing pipelines using Pandas, reducing manual data entry by 70%</li>
                        <li>Optimized PostgreSQL database queries and indexing strategies, improving query performance by 45%</li>
                    </ul>
                </div>
            </div>
            <div class="experience-item">
                <div class="experience-header">
                    <strong>Software Engineer</strong>
                    <span class="experience-dates">February 2020 - June 2021</span>
                </div>
                <span class="company">Tech Solutions Private Limited</span>
                <div class="experience-description">
                    <ul>
                        <li>Developed JavaScript-based frontend components integrated with backend APIs</li>
                        <li>Implemented database migrations and schema optimizations in PostgreSQL</li>
                        <li>Built Node.js build tools and deployment scripts, streamlining development workflow</li>
                    </ul>
                </div>
            </div>
            <div class="experience-item">
                <div class="experience-header">
                    <strong>Junior Developer</strong>
                    <span class="experience-dates">June 2019 - January 2020</span>
                </div>
                <span class="company">Digital Solutions Corp</span>
                <div class="experience-description">
                    <ul>
                        <li>Contributed to development of web applications using HTML, CSS, JavaScript, and jQuery</li>
                        <li>Assisted in API integration and testing using Postman and automated test scripts</li>
                        <li>Participated in code reviews and learned best practices for version control with Git</li>
                    </ul>
                </div>
            </div>
        `,
        '{{educations}}': `
            <div class="education-item">
                <div class="education-header">
                    <strong>M.S. Computer Science</strong>
                    <span class="education-dates">2023</span>
                </div>
                <span class="institution">University of Dayton, Ohio | GPA: 3.85/4.0</span>
            </div>
        `,
        '{{skills}}': 'React, JavaScript, TypeScript, HTML/CSS, Python (Flask, Pandas), RESTful APIs, PostgreSQL, kdb+, Docker, Kubernetes, Jenkins, Git, AWS EC2, S3, Node/NPM, Shell scripting, Linux/Unix, OIDC, Kerberos',
        '{{projects}}': `
            <div class="project-item">
                <div class="project-header">
                    <strong>Client Coverage Automation Platform</strong>
                </div>
                <div class="project-description">Developed full stack application using React and Flask to automate banker client coverage workflows, reducing routine task time by 55%</div>
            </div>
            <div class="project-item">
                <div class="project-header">
                    <strong>Deal Pipeline Analytics Dashboard</strong>
                </div>
                <div class="project-description">Created React-based analytics dashboard with TypeScript to visualize deal pipeline metrics, enabling real-time tracking</div>
            </div>
        `,
        '{{certifications}}': `
            <div class="certification-item"><strong>AWS Certified Machine Learning - Specialty</strong></div>
            <div class="certification-item"><strong>Google Cloud Professional Machine Learning Engineer (In Progress)</strong></div>
            <div class="certification-item"><strong>Cisco Certified Network Associate (CCNA)</strong></div>
        `,
        '{{publications}}': '',
    },
];
