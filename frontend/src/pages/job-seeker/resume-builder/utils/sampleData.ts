export const defaultSampleResumeData = {
    full_name: 'John Smith',
    first_name: 'John',
    last_name: 'Smith',
    headline: 'Virtualization Administrator',
    email: 'john.smith@email.com',
    phone: '(555) 123-4567',
    linkedin: 'linkedin.com/in/johnsmith',
    github: 'github.com/johnsmith',
    website: '',
    address: 'Cincinnati, United States',
    summary: 'Results-driven Virtualization Administrator with 8+ years of hands-on experience managing enterprise environments across VMware vSphere, Nutanix AHV, and Microsoft Azure. Skilled in deploying, configuring, and optimizing ESXi hosts, clusters, and virtual machines, as well as supporting Nutanix infrastructure using Prism Central/Prism Element and cluster lifecycle operations. Experienced in backup and recovery using Veeam and Rubrik, and in administering server platforms including Cisco UCS, HPE ProLiant, and Dell PowerEdge.',
    experiences: `
        <div class="experience-item">
            <div class="experience-header">
                <strong>Infrastructure Engineer</strong>
                <span class="company">Tech Solutions Inc | United States</span>
            </div>
            <div class="experience-dates">02/2024 - Present</div>
            <div class="experience-description">
                <ul style="padding-left: 18px; margin-top: 2px;">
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
                <span class="company">University Systems | Cincinnati, United States</span>
            </div>
            <div class="experience-dates">08/2022 - 04/2024</div>
            <div class="experience-description">
                <ul style="padding-left: 18px; margin-top: 2px;">
                    <li>Led troubleshooting and resolution of Veeam Backup & Replication issues, reducing backup job failure rate by 60%</li>
                    <li>Performed advanced troubleshooting on Cisco UCS environments integrated with VMware</li>
                    <li>Configured and managed Veeam and Rubrik solutions for enterprise-wide backup, replication, and disaster recovery testing</li>
                    <li>Used Nutanix Move to migrate virtual machines from VMware/legacy hosts to AHV with minimal downtime</li>
                </ul>
            </div>
        </div>
        <div class="experience-item">
            <div class="experience-header">
                <strong>Systems Administrator</strong>
                <span class="company">Cloud Services Ltd | Pune, India</span>
            </div>
            <div class="experience-dates">03/2019 - 08/2021</div>
            <div class="experience-description">
                <ul style="padding-left: 18px; margin-top: 2px;">
                    <li>Provided in-depth troubleshooting for Veeam backup failures, including VM snapshot creation/removal errors</li>
                    <li>Managed daily ESXi host and cluster administration, including performance tuning and capacity planning</li>
                    <li>Planned and executed patching cycles for RHEL/Ubuntu hosts, validated services post-patch</li>
                </ul>
            </div>
        </div>
    `,
    educations: `
        <div class="education-item">
            <div class="education-header">
                <strong>Master of Science, Information Technology</strong>
                <span class="field"></span>
            </div>
            <div class="institution">University of Cincinnati | GPA - 4.0</div>
            <div class="education-dates">2023</div>
        </div>
    `,
    skills: `
        <div class="skills-col skills-col-left">
            <div class="skill-category-group">
                <div class="skill-category-inline">
                    <strong>Virtualization</strong>
                    <div class="skill-bar-container"><div class="skill-bar-fill" style="width:90%;"></div></div>
                </div>
                <div class="skill-list">VMware vSphere, Nutanix AHV, Prism Central, Prism Element, ESXi</div>
            </div>
            <div class="skill-category-group">
                <div class="skill-category-inline">
                    <strong>Server Platforms</strong>
                    <div class="skill-bar-container"><div class="skill-bar-fill" style="width:82%;"></div></div>
                </div>
                <div class="skill-list">Cisco UCS, HPE ProLiant, Dell PowerEdge</div>
            </div>
            <div class="skill-category-group">
                <div class="skill-category-inline">
                    <strong>Monitoring &amp; Tools</strong>
                    <div class="skill-bar-container"><div class="skill-bar-fill" style="width:78%;"></div></div>
                </div>
                <div class="skill-list">Splunk, Zabbix, Active Directory, vRealize Operations</div>
            </div>
        </div>
        <div class="skills-col skills-col-right">
            <div class="skill-category-group">
                <div class="skill-category-inline">
                    <strong>Backup &amp; Recovery</strong>
                    <div class="skill-bar-container"><div class="skill-bar-fill" style="width:88%;"></div></div>
                </div>
                <div class="skill-list">Veeam Backup &amp; Replication, Rubrik, Disaster Recovery</div>
            </div>
            <div class="skill-category-group">
                <div class="skill-category-inline">
                    <strong>Cloud &amp; DevOps</strong>
                    <div class="skill-bar-container"><div class="skill-bar-fill" style="width:75%;"></div></div>
                </div>
                <div class="skill-list">AWS, Azure, Terraform, PowerShell, Shell Scripting</div>
            </div>
        </div>
    `,
    projects: `
        <div class="project-item">
            <div class="project-header">
                <strong>Cloud Migration Strategy</strong>
                <span class="project-link">github.com/tech-migration</span>
            </div>
            <div class="project-dates">01/2023 - 06/2023</div>
            <div class="project-description">
                <ul style="padding-left: 18px; margin-top: 2px;">
                    <li>Designed and executed the migration of 200+ legacy on-premise VMs to AWS/Azure</li>
                    <li>Implemented infrastructure as code using Terraform to ensure reproducible environments</li>
                </ul>
            </div>
        </div>
    `,
    certifications: `
        <div class="certification-item">
            <div class="certification-header">
                <strong>VMware Certified Professional (VCP-DCV)</strong>
                <span class="certification-issuer">VMware</span>
            </div>
            <div class="certification-dates">2023</div>
        </div>
        <div class="certification-item">
            <div class="certification-header">
                <strong>Nutanix Certified Professional (NCP-MCI)</strong>
                <span class="certification-issuer">Nutanix</span>
            </div>
            <div class="certification-dates">2022</div>
        </div>
        <div class="certification-item">
            <div class="certification-header">
                <strong>AWS Certified Solutions Architect</strong>
                <span class="certification-issuer">Amazon Web Services</span>
            </div>
        </div>
    `,
    publications: '',
};

export const sampleResumesData: Record<string, Record<string, string>> = {
    'classic': defaultSampleResumeData,
    'modern': {
        full_name: 'Sarah Johnson',
        first_name: 'Sarah',
        last_name: 'Johnson',
        headline: 'Application Developer (Site Reliability Engineer)',
        email: 'sarah.johnson@email.com',
        phone: '(555) 987-6543',
        linkedin: 'linkedin.com/in/sarahjohnson',
        github: 'github.com/sarahjohnson',
        website: '',
        address: 'New York, NY',
        summary: 'Driven and innovative Site Reliability Engineer with robust experience in automated monitoring, disaster recovery, and high-availability infrastructure. Recognized for strong analytical skills and improving deployment efficiency, maintaining stringent SLA compliance for crucial applications.',
        experiences: `
            <div class="experience-item">
                <div class="experience-header">
                    <strong>Application Developer (Site Reliability Engineer)</strong>
                    <span class="company">ADP, USA</span>
                </div>
                <div class="experience-dates">Aug 2025 - Present</div>
                <div class="experience-description">
                    <ul style="padding-left: 18px; margin-top: 2px;">
                        <li>Built AI/ML-powered automation bot for Kubernetes operations using NLP to automate log analysis and troubleshooting</li>
                        <li>Led monitoring strategies for Container Services Kubernetes and AWS achieving 30% decrease in downtime using Dynatrace</li>
                        <li>Designed automated monitoring and incident management workflows using OpsGenie, AWS (SNS, Lambda, Python), reducing MTTR by 35%</li>
                    </ul>
                </div>
            </div>
            <div class="experience-item">
                <div class="experience-header">
                    <strong>Associate Application Developer (Site Reliability Engineer)</strong>
                    <span class="company">ADP, USA</span>
                </div>
                <div class="experience-dates">Jul 2023 - Aug 2025</div>
                <div class="experience-description">
                    <ul style="padding-left: 18px; margin-top: 2px;">
                        <li>Led company-wide Disaster Recovery strategy for critical systems hosted across multiple cloud environments</li>
                        <li>Built monitoring tools for microservices on Datadog, Splunk, Dynatrace leading to 25% quicker issue detection</li>
                        <li>Developed automation scripts for CI/CD pipeline (Jenkins) and internal deployments in Python</li>
                    </ul>
                </div>
            </div>
            <div class="experience-item">
                <div class="experience-header">
                    <strong>Application Developer Intern</strong>
                    <span class="company">ADP, USA</span>
                </div>
                <div class="experience-dates">Jun 2022 - Aug 2022</div>
                <div class="experience-description">
                    <ul style="padding-left: 18px; margin-top: 2px;">
                        <li>Led UI development integrating Splunk logs for client-centric views using JavaScript, Node.js, HTML, and CSS</li>
                        <li>Directed product management for CFO Team, creating Power BI/ServiceNow dashboards</li>
                        <li>Participated in agile development processes and code review sessions</li>
                    </ul>
                </div>
            </div>
            <div class="experience-item">
                <div class="experience-header">
                    <strong>Software Development Intern</strong>
                    <span class="company">Cloud Infrastructure Inc, USA</span>
                </div>
                <div class="experience-dates">May 2021 - Aug 2021</div>
                <div class="experience-description">
                    <ul style="padding-left: 18px; margin-top: 2px;">
                        <li>Developed Python scripts for automated infrastructure provisioning and configuration management</li>
                        <li>Assisted in migrating legacy applications to containerized environments using Docker</li>
                        <li>Created monitoring dashboards using Grafana and Prometheus for cloud infrastructure metrics</li>
                    </ul>
                </div>
            </div>
            <div class="experience-item">
                <div class="experience-header">
                    <strong>Junior Software Developer</strong>
                    <span class="company">Tech Startup Solutions, USA</span>
                </div>
                <div class="experience-dates">Jan 2021 - Apr 2021</div>
                <div class="experience-description">
                    <ul style="padding-left: 18px; margin-top: 2px;">
                        <li>Contributed to frontend development using React and JavaScript for web applications</li>
                        <li>Participated in agile development processes and daily stand-up meetings</li>
                        <li>Assisted in debugging and testing web applications across different browsers</li>
                    </ul>
                </div>
            </div>
            <div class="experience-item">
                <div class="experience-header">
                    <strong>IT Support Intern</strong>
                    <span class="company">University IT Department, USA</span>
                </div>
                <div class="experience-dates">Sep 2020 - Dec 2020</div>
                <div class="experience-description">
                    <ul style="padding-left: 18px; margin-top: 2px;">
                        <li>Provided technical support for students and faculty with hardware and software issues</li>
                        <li>Maintained computer labs and ensured all systems were running efficiently</li>
                        <li>Created documentation for common troubleshooting procedures and user guides</li>
                    </ul>
                </div>
            </div>
        `,
        educations: `
            <div class="education-item">
                <div class="education-header">
                    <strong>Master of Science</strong>
                    <span class="field">Computer Science</span>
                </div>
                <div class="education-gpa">GPA: 3.70</div>
                <div class="institution">Stevens Institute of Technology<span class="education-location">, New Jersey</span></div>
                <div class="education-dates">May 2023</div>
            </div>
            <div class="education-item">
                <div class="education-header">
                    <strong>Bachelor of Engineering</strong>
                    <span class="field">Electronics and Communication</span>
                </div>
                <div class="education-gpa">GPA: 8.00</div>
                <div class="institution">Sri Krishna College of Engineering and Technology<span class="education-location">, India</span></div>
                <div class="education-dates">June 2020</div>
            </div>
        `,
        skills: `
            <div class="skill-category-group"><span class="skill-category-inline"><strong>Languages:</strong> <span style="font-weight: normal;">Python, JavaScript, TypeScript, Java</span></span></div>
            <div class="skill-category-group"><span class="skill-category-inline"><strong>DevOps & Infrastructure:</strong> <span style="font-weight: normal;">Docker, Kubernetes, Terraform, Linux, Jenkins, AWS Services, GCP, Open Stack</span></span></div>
            <div class="skill-category-group"><span class="skill-category-inline"><strong>Monitoring:</strong> <span style="font-weight: normal;">Dynatrace, Splunk, Kibana, Datadog</span></span></div>
            <div class="skill-category-group"><span class="skill-category-inline"><strong>Frontend:</strong> <span style="font-weight: normal;">React, Angular JS, Node.js, HTML, CSS, Bootstrap, RESTful Services</span></span></div>
            <div class="skill-category-group"><span class="skill-category-inline"><strong>Tools:</strong> <span style="font-weight: normal;">Git, Postman, VSCode</span></span></div>
        `,
        projects: '',
        certifications: '',
        publications: '',
    },
    'professional': {
        full_name: 'Michael Chen',
        first_name: 'Michael',
        last_name: 'Chen',
        headline: 'Full Stack Developer',
        email: 'michael.chen@email.com',
        phone: '(555) 456-7890',
        linkedin: 'linkedin.com/in/michaelchen',
        github: 'github.com/michaelchen',
        website: 'github.com/michaelchen',
        address: 'New York, New York, USA',
        summary: 'Full Stack Developer with 4+ years designing and delivering high-impact web applications for financial services and capital markets. Expert in React (TypeScript), Python (Flask, Pandas), PostgreSQL & kdb+, containerized services (Docker, Kubernetes), and end-to-end CI/CD pipelines (Jenkins, Git). Built deal analytics platforms processing $8B+ in transaction volume annually, reducing banker workflow time by 55% and accelerating client-facing delivery by 40%.',
        experiences: `
            <div class="experience-item">
                <div class="experience-header">
                    <strong>Fullstack Engineer</strong>
                    <span class="company">Financial Services LLC</span>
                </div>
                <div class="experience-dates">January 2024 - Present</div>
                <div class="experience-description">
                    <ul style="padding-left: 18px; margin-top: 2px;">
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
                    <span class="company">Tech Solutions Private Limited</span>
                </div>
                <div class="experience-dates">July 2021 - July 2023</div>
                <div class="experience-description">
                    <ul style="padding-left: 18px; margin-top: 2px;">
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
                    <span class="company">Tech Solutions Private Limited</span>
                </div>
                <div class="experience-dates">February 2020 - June 2021</div>
                <div class="experience-description">
                    <ul style="padding-left: 18px; margin-top: 2px;">
                        <li>Developed JavaScript-based frontend components integrated with backend APIs</li>
                        <li>Implemented database migrations and schema optimizations in PostgreSQL</li>
                        <li>Built Node.js build tools and deployment scripts, streamlining development workflow</li>
                    </ul>
                </div>
            </div>
        `,
        educations: `
            <div class="education-item">
                <div class="education-header">
                    <strong>M.S. Computer Science</strong>
                </div>
                <div class="institution">University of Dayton<span class="education-location">, Ohio</span></div>
                <div class="education-gpa">GPA: 3.85</div>
                <div class="education-dates">2023</div>
            </div>
        `,
        skills: `
            <div class="skill-category-group"><span class="skill-category-inline"><strong>Frontend:</strong> <span style="font-weight: normal;">React, JavaScript, TypeScript, HTML/CSS</span></span></div>
            <div class="skill-category-group"><span class="skill-category-inline"><strong>Backend & APIs:</strong> <span style="font-weight: normal;">Python (Flask, Pandas), RESTful APIs, WebAPIs, HTTP protocols</span></span></div>
            <div class="skill-category-group"><span class="skill-category-inline"><strong>Databases:</strong> <span style="font-weight: normal;">PostgreSQL, kdb+, database optimization</span></span></div>
            <div class="skill-category-group"><span class="skill-category-inline"><strong>DevOps & Infrastructure:</strong> <span style="font-weight: normal;">Docker, Kubernetes, CI/CD (Jenkins, Git), cloud deployment (AWS EC2, S3)</span></span></div>
            <div class="skill-category-group"><span class="skill-category-inline"><strong>Tools & Build Systems:</strong> <span style="font-weight: normal;">Node/NPM, Git, Shell scripting, Linux/Unix</span></span></div>
            <div class="skill-category-group"><span class="skill-category-inline"><strong>Authentication & Security:</strong> <span style="font-weight: normal;">OIDC, Kerberos, secure authentication mechanisms</span></span></div>
            <div class="skill-category-group"><span class="skill-category-inline"><strong>Development Practices:</strong> <span style="font-weight: normal;">SDLC processes, Agile methodologies, cross-functional collaboration</span></span></div>
            <div class="skill-category-group"><span class="skill-category-inline"><strong>Domain Expertise:</strong> <span style="font-weight: normal;">Municipal finance applications, deal pipeline automation, client coverage systems</span></span></div>
        `,
        projects: `
            <div class="project-item">
                <div class="project-header">
                    <strong>Client Coverage Automation Platform</strong>
                </div>
                <div class="project-description">
                    <ul style="padding-left: 18px; margin-top: 2px;">
                        <li>Developed full stack application using React and Flask to automate banker client coverage workflows, reducing routine task time by 55%</li>
                        <li>Built data aggregation APIs integrated with PostgreSQL to consolidate client portfolio data from multiple sources, improving data accuracy by 40%</li>
                        <li>Deployed on Kubernetes with Docker containerization, ensuring 99.9% availability and seamless scalability during peak coverage periods</li>
                        <li>Collaborated with Public Finance bankers to identify pain points and iterate on feature design, delivering measurable productivity gains</li>
                    </ul>
                </div>
            </div>
            <div class="project-item">
                <div class="project-header">
                    <strong>Deal Pipeline Analytics Dashboard</strong>
                </div>
                <div class="project-description">
                    <ul style="padding-left: 18px; margin-top: 2px;">
                        <li>Created React-based analytics dashboard with TypeScript to visualize deal pipeline metrics, enabling real-time tracking of municipal bond underwriting progress</li>
                        <li>Developed Python Flask backend integrated with kdb+ for high-performance time-series data queries, delivering insights 10x faster than legacy Excel-based reporting</li>
                        <li>Implemented CI/CD pipeline using Jenkins for automated testing and deployment, reducing release cycle time from 2 weeks to 3 days</li>
                    </ul>
                </div>
            </div>
        `,
        certifications: `
            <div class="certification-item"><div class="certification-header"><strong>AWS Certified Machine Learning - Specialty</strong></div></div>
            <div class="certification-item"><div class="certification-header"><strong>Google Cloud Professional Machine Learning Engineer (In Progress)</strong></div></div>
            <div class="certification-item"><div class="certification-header"><strong>Cisco Certified Network Associate (CCNA)</strong></div></div>
        `,
        publications: `
            <div class="publication-item" data-resume-item="publication">
                <div class="publication-header"><strong>Optimizing Microservices with Event-Driven Architecture</strong></div>
                <div class="publication-publisher">IEEE Software Engineering Journal</div>
                <div class="publication-date">March 2023</div>
            </div>
            <div class="publication-item" data-resume-item="publication">
                <div class="publication-header"><strong>PostgreSQL Performance Tuning for High-Volume Financial Systems</strong></div>
                <div class="publication-publisher">ACM SIGMOD</div>
                <div class="publication-date">November 2022</div>
            </div>
        `,
    },
    '201': {
        full_name: 'Olivia Bennett',
        first_name: 'Olivia',
        last_name: 'Bennett',
        headline: 'Head of Customer Service',
        email: 'olivia.bennett@email.com',
        phone: '+61 412 683 947',
        location: 'Sydney, Australia',
        linkedin: 'linkedin.com/in/olivia-bennett',
        website: '',
        github: '',
        summary: 'Customer service leader with over 16 years of experience building high-performing support functions across retail, telecom, financial services, and digital service environments. Brings strong expertise in service operations, team leadership, customer journey improvement, and quality management across multi-site and omnichannel teams. Known for driving measurable gains in customer satisfaction, first-contact resolution, and workforce efficiency through process redesign, coaching frameworks, and service analytics. Well aligned with senior customer experience and service leadership roles that require operational discipline, people development, and scalable service strategy.',
        experiences: `
            <div class="r-exp-item">
                <div class="r-exp-header">
                    <div class="r-exp-left">
                        <span class="r-exp-role">Head of Customer Service, </span><span class="r-exp-company">BrightWave Mobile</span>
                    </div>
                    <div class="r-exp-right">2020 – Present | Sydney, Australia</div>
                </div>
                <ul class="r-exp-bullets" style="padding-left: 14px; margin-top: 2px;">
                    <li>Directed customer service operations across phone, email, live chat, and social channels, supporting over 1.2 million customers annually.</li>
                    <li>Led a team of 6 managers and 145 service professionals, improving CSAT from 84% to 92% within two years.</li>
                    <li>Drove service transformation initiatives, including workforce planning, QA redesign, and knowledge base optimisation, reducing average handling time by 18%.</li>
                    <li>Partnered with product and operations leaders to improve escalation management and complaint resolution, strengthening retention in key customer segments.</li>
                </ul>
            </div>
            <div class="r-exp-item">
                <div class="r-exp-header">
                    <div class="r-exp-left">
                        <span class="r-exp-role">Customer Service Director, </span><span class="r-exp-company">Southern Lane Retail Group</span>
                    </div>
                    <div class="r-exp-right">2016 – 2020 | Melbourne, Australia</div>
                </div>
                <ul class="r-exp-bullets" style="padding-left: 14px; margin-top: 2px;">
                    <li>Oversaw customer contact centre and in-store service support functions across Australia, maintaining service consistency during a major omnichannel expansion.</li>
                    <li>Scaled performance management and training programs that increased first-contact resolution and reduced repeat contacts across core service queues.</li>
                    <li>Introduced service dashboards and root-cause analysis routines, enabling faster decisions on staffing, service recovery, and policy improvements.</li>
                </ul>
            </div>
            <div class="r-exp-item">
                <div class="r-exp-header">
                    <div class="r-exp-left">
                        <span class="r-exp-role">Senior Customer Experience Manager, </span><span class="r-exp-company">Pacific Utility Services</span>
                    </div>
                    <div class="r-exp-right">2012 – 2016 | Brisbane, Australia</div>
                </div>
                <ul class="r-exp-bullets" style="padding-left: 14px; margin-top: 2px;">
                    <li>Managed frontline and back-office customer service teams handling billing, account enquiries, and complaint cases for customers.</li>
                    <li>Improved service level performance through scheduling changes, coaching standards, and revised workflows across high-volume periods.</li>
                    <li>Worked closely with compliance and operations teams to strengthen complaint handling practices and improve audit readiness.</li>
                </ul>
            </div>
            <div class="r-exp-item">
                <div class="r-exp-header">
                    <div class="r-exp-left">
                        <span class="r-exp-role">Customer Service Manager, </span><span class="r-exp-company">Eastshore Financial Services</span>
                    </div>
                    <div class="r-exp-right">2008 – 2012 | Sydney, Australia</div>
                </div>
                <ul class="r-exp-bullets" style="padding-left: 14px; margin-top: 2px;">
                    <li>Led a team of advisors delivering phone-based customer support, account servicing, and issue resolution for consumer banking products.</li>
                    <li>Optimised onboarding and call quality processes, supporting stronger service consistency and improved new starter ramp-up times.</li>
                    <li>Coordinated daily roster coverage and assisted with workload balancing during high-volume service periods.</li>
                </ul>
            </div>
        `,
        educations: `
            <div class="r-edu-item">
  <div class="r-edu-row">
    <div class="r-edu-left"><span class="r-edu-degree">Master of Business Administration</span>, <span class="r-edu-school">Macquarie University</span></div>
  </div>
  <div class="r-edu-row meta-row">
    <div class="r-edu-left">Sydney, Australia</div>
    <div class="r-edu-right">2014 – 2016</div>
  </div>
            </div>
            <div class="r-edu-item">
  <div class="r-edu-row">
    <div class="r-edu-left"><span class="r-edu-degree">Graduate Certificate in Leadership and Management</span>, <span class="r-edu-school">RMIT University</span></div>
  </div>
  <div class="r-edu-row meta-row">
    <div class="r-edu-left">Melbourne, Australia</div>
    <div class="r-edu-right">2012 – 2013</div>
  </div>
            </div>
            <div class="r-edu-item">
  <div class="r-edu-row">
    <div class="r-edu-left"><span class="r-edu-degree">Advanced Diploma of Customer Engagement</span>, <span class="r-edu-school">TAFE NSW</span></div>
  </div>
  <div class="r-edu-row meta-row">
    <div class="r-edu-left">Sydney, Australia</div>
    <div class="r-edu-right">2009 – 2010</div>
  </div>
            </div>
            <div class="r-edu-item">
  <div class="r-edu-row">
    <div class="r-edu-left"><span class="r-edu-degree">Bachelor of Business</span>, <span class="r-edu-school">University of Technology Sydney</span></div>
  </div>
  <div class="r-edu-row meta-row">
    <div class="r-edu-left">Sydney, Australia</div>
    <div class="r-edu-right">2004 – 2007</div>
  </div>
            </div>
        `,
        skills: `
            
                <div class="skill-item">Customer Service Operations</div>
                <div class="skill-item">Contact Centre Leadership</div>
                <div class="skill-item">Workforce Planning</div>
                <div class="skill-item">Customer Journey Mgmt</div>
                <div class="skill-item">Quality Assurance</div>
                <div class="skill-item">Complaint Resolution</div>
                <div class="skill-item">Performance Coaching</div>
                <div class="skill-item">Service Process Optimisation</div>
                <div class="skill-item">Stakeholder Management</div>
                <div class="skill-item">Change Management</div>
                <div class="skill-item">Service Analytics</div>
                <div class="skill-item">Team Development</div>
        `,
        projects: '',
        certifications: `
            
                <div class="cert-item">Certified Customer Experience Professional (CCXP)</div>
                <div class="cert-item">Customer Journey Mapping Certification</div>
                <div class="cert-item">ITIL 4 Foundation</div>
                <div class="cert-item">Advanced Certificate in Service Operations</div>
                <div class="cert-item">Diploma of Leadership and Management</div>
                <div class="cert-item">Prosci Change Management Certification</div>
                <div class="cert-item">Lean Six Sigma Green Belt</div>
                <div class="cert-item">Certified Contact Centre Manager</div>
        `,
        publications: '',
    },
    '204': {
        full_name: 'Charlotte Bennett',
        first_name: 'Charlotte',
        last_name: 'Bennett',
        headline: 'Financial Analyst',
        email: 'charlotte.b@email.com',
        phone: '+1 (555) 123-4567',
        location: 'New York, NY',
        linkedin: 'linkedin.com/in/charlotte-bennett',
        website: '',
        github: '',
        summary: 'Detail-oriented Financial Analyst with 5+ years of experience in corporate finance, financial modeling, and data analytics. Proven track record of delivering actionable insights to executive leadership, streamlining reporting processes, and optimizing financial performance across multiple divisions.',
        experiences: `
            <div class="r-exp-item cp-allow-split" data-resume-item="experience">
                <div class="r-exp-header">
                    <span class="r-exp-role">Senior Financial Analyst,</span> <span class="r-exp-company">Global Financial Services</span>
                </div>
                <div class="r-exp-right">Jan 2021 – Present | New York, NY</div>
                <ul class="r-exp-bullets">
                    <li>Led the annual budgeting and quarterly forecasting processes for a $500M business unit, improving forecast accuracy by 15% year-over-year.</li>
                    <li>Developed complex financial models to evaluate potential M&A targets and strategic partnerships, presenting recommendations directly to the CFO.</li>
                    <li>Automated key financial reporting processes using advanced Excel and Power BI, saving the team over 20 hours per week in manual data aggregation.</li>
                    <li>Partnered with cross-functional teams to identify cost-saving opportunities, resulting in a 5% reduction in operating expenses.</li>
                </ul>
            </div>
            <div class="r-exp-item cp-allow-split" data-resume-item="experience">
                <div class="r-exp-header">
                    <span class="r-exp-role">Financial Analyst,</span> <span class="r-exp-company">Peak Consulting Partners</span>
                </div>
                <div class="r-exp-right">Jun 2018 – Dec 2020 | Boston, MA</div>
                <ul class="r-exp-bullets">
                    <li>Conducted in-depth financial and operational analyses for Fortune 500 clients, delivering strategic recommendations to improve profitability.</li>
                    <li>Created interactive dashboards in Tableau to visualize key performance indicators (KPIs), enabling faster decision-making for client leadership teams.</li>
                    <li>Assisted in the preparation of board-level presentations, clearly communicating complex financial concepts and data-driven insights.</li>
                </ul>
            </div>
        `,
        educations: `
            <div class="r-edu-item" data-resume-item="education">
  <div class="r-edu-row">
    <div class="r-edu-left"><span class="r-edu-degree">Master of Business Administration (MBA)</span>, <span class="r-edu-school">Harvard Business School</span></div>
    <div class="r-edu-right">GPA: 3.9</div>
  </div>
  <div class="r-edu-row meta-row">
    <div class="r-edu-left">Boston, MA</div>
    <div class="r-edu-right">May 2018</div>
  </div>
            </div>
            <div class="r-edu-item" data-resume-item="education">
  <div class="r-edu-row">
    <div class="r-edu-left"><span class="r-edu-degree">Bachelor of Science in Finance</span>, <span class="r-edu-school">University of Pennsylvania</span></div>
    <div class="r-edu-right">GPA: 3.8</div>
  </div>
  <div class="r-edu-row meta-row">
    <div class="r-edu-left">Philadelphia, PA</div>
    <div class="r-edu-right">May 2016</div>
  </div>
            </div>
        `,
        skills: `
            <div class="skill-item">Financial Modeling</div>
            <div class="skill-item">Data Analytics</div>
            <div class="skill-item">Budgeting & Forecasting</div>
            <div class="skill-item">Advanced Excel</div>
            <div class="skill-item">Power BI</div>
            <div class="skill-item">Tableau</div>
            <div class="skill-item">SQL</div>
            <div class="skill-item">Strategic Planning</div>
            <div class="skill-item">Corporate Finance</div>
            <div class="skill-item">M&A Analysis</div>
        `,
        projects: '',
        certifications: `
            <div class="skill-item">Chartered Financial Analyst (CFA) Level II Candidate</div>
            <div class="skill-item">Financial Modeling & Valuation Analyst (FMVA)</div>
        `,
        publications: '',
    }
};

/**
 * Canonical section orders for known template types.
 *
 * These define the AUTHORITATIVE section order for each template type.
 * They are applied:
 *   1. In the Resume Template card previews (ResumeBuilder landing page)
 *   2. In the popup template previews (TemplateSelection page)
 *   3. In the Resume Editor section panel and live preview
 *   4. In downloaded PDFs/DOCXs (via the sectionOrder passed to the backend)
 *
 * Only template types whose HTML stored in the DB has a non-canonical order
 * need an entry here. Templates that are already correct can be omitted.
 *
 * Section key names must match those used in the template HTML placeholders
 * ({{summary}}, {{skills}}, {{experiences}}, {{projects}}, {{educations}},
 *  {{certifications}}, {{publications}}).
 */
export const TEMPLATE_TYPE_CANONICAL_ORDERS: Record<string, string[]> = {
    // Template 3 — Professional / Full Stack Developer
    // Desired order: Summary ? Skills ? Professional Experience ? Projects
    //                ? Education ? Certifications ? Publications
    'professional': [
        'summary',
        'skills',
        'experiences',
        'projects',
        'educations',
        'certifications',
        'publications',
    ],
};
