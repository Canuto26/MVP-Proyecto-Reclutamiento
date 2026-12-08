export const SPECIALTY_GROUPS = [
  {
    title: 'Desarrollo de Software',
    items: [
      'Programación de aplicaciones web',
      'Desarrollo móvil (Android, iOS)',
      'Desarrollo de escritorio',
      'Ingeniería de software',
      'Arquitectura de software',
      'DevOps',
    ],
  },
  {
    title: 'Bases de Datos',
    items: [
      'Administración de bases de datos (DBA)',
      'Diseño de bases de datos',
      'Big Data',
      'Data Warehousing',
      'Bases de datos distribuidas',
    ],
  },
  {
    title: 'Ciencia de Datos e Inteligencia Artificial',
    items: [
      'Ciencia de datos',
      'Machine Learning',
      'Inteligencia Artificial',
      'Deep Learning',
      'Procesamiento de lenguaje natural (NLP)',
      'Visión por computador',
    ],
  },
  {
    title: 'Redes y Telecomunicaciones',
    items: [
      'Diseño de redes',
      'Administración de redes',
      'Redes inalámbricas',
      'Telecomunicaciones',
      'Redes definidas por software (SDN)',
    ],
  },
  {
    title: 'Ciberseguridad',
    items: [
      'Seguridad informática',
      'Hacking ético (Ethical Hacking)',
      'Seguridad de redes',
      'Análisis forense digital',
      'Gestión de riesgos tecnológicos',
      'Ciberinteligencia',
    ],
  },
  {
    title: 'Computación en la Nube (Cloud Computing)',
    items: [
      'Arquitectura Cloud',
      'Administración de servicios en AWS',
      'Microsoft Azure',
      'Google Cloud Platform',
      'Cloud Security',
    ],
  },
  {
    title: 'Infraestructura y Sistemas',
    items: [
      'Administración de servidores',
      'Sistemas operativos',
      'Virtualización',
      'Contenedores (Docker, Kubernetes)',
      'Centros de datos (Data Centers)',
    ],
  },
  {
    title: 'Ingeniería de Datos',
    items: ['Data Engineering', 'Integración de datos', 'ETL/ELT', 'Plataformas analíticas'],
  },
  {
    title: 'Sistemas Empresariales',
    items: [
      'ERP (SAP, Oracle, Dynamics)',
      'CRM',
      'Business Intelligence (BI)',
      'Transformación digital',
    ],
  },
  {
    title: 'Gestión de TI',
    items: [
      'Gestión de proyectos tecnológicos',
      'Gobierno de TI',
      'Auditoría de sistemas',
      'ITIL',
      'Gestión de servicios tecnológicos',
    ],
  },
  {
    title: 'Sistemas Embebidos e IoT',
    items: [
      'Internet de las Cosas (IoT)',
      'Sistemas embebidos',
      'Automatización industrial',
      'Robótica',
    ],
  },
  {
    title: 'Videojuegos y Realidad Virtual',
    items: [
      'Desarrollo de videojuegos',
      'Realidad Virtual (VR)',
      'Realidad Aumentada (AR)',
      'Simulación interactiva',
    ],
  },
  {
    title: 'Blockchain',
    items: [
      'Desarrollo de contratos inteligentes',
      'Criptografía aplicada',
      'Soluciones blockchain empresariales',
    ],
  },
  {
    title: 'Investigación y Computación Avanzada',
    items: [
      'Computación de alto rendimiento (HPC)',
      'Computación cuántica',
      'Investigación en algoritmos',
    ],
  },
  {
    title: 'UX, Producto Digital y Experiencia de Usuario',
    items: [
      'Diseño UX/UI',
      'Producto digital',
      'Investigación de usuarios',
      'Arquitectura de información',
    ],
  },
]

export const SPECIALTIES = SPECIALTY_GROUPS.flatMap((group) => group.items)

export function specialtyOptions(current) {
  if (current && !SPECIALTIES.includes(current)) {
    return [current, ...SPECIALTIES]
  }
  return SPECIALTIES
}

export const AVAILABILITY_OPTIONS = [
  { value: 'disponible', label: 'Disponible para oportunidades' },
  { value: 'abierto', label: 'Abierto a ofertas' },
  { value: 'no_disponible', label: 'No disponible por ahora' },
]

export const WORK_MODALITY_OPTIONS = [
  { value: 'remoto', label: 'Remoto' },
  { value: 'hibrido', label: 'Híbrido' },
  { value: 'presencial', label: 'Presencial' },
]

export const LEVEL_OPTIONS = [
  { value: 'basico', label: 'Básico' },
  { value: 'intermedio', label: 'Intermedio' },
  { value: 'avanzado', label: 'Avanzado' },
]

export const ORG_TYPE_OPTIONS = [
  { value: 'empresa', label: 'Empresa' },
  { value: 'startup', label: 'Startup' },
  { value: 'microempresa', label: 'Microempresa' },
  { value: 'otro', label: 'Otro' },
]

export const COMPETENCY_GROUPS = [
  {
    title: 'Lenguajes de programación',
    items: ['Python', 'Java', 'C#', 'C++', 'JavaScript', 'TypeScript', 'PHP', 'Kotlin', 'Swift', 'Go', 'Rust'],
  },
  {
    title: 'Desarrollo web — Frontend',
    items: ['HTML5', 'CSS3', 'JavaScript', 'React', 'Angular', 'Vue.js', 'Bootstrap'],
  },
  {
    title: 'Desarrollo web — Backend',
    items: ['Node.js', 'Spring Boot', 'ASP.NET', 'Django', 'Laravel', 'Express.js', 'Flask'],
  },
  {
    title: 'Bases de datos — Relacionales',
    items: ['MySQL', 'PostgreSQL', 'SQL Server', 'Oracle Database'],
  },
  {
    title: 'Bases de datos — NoSQL',
    items: ['MongoDB', 'Cassandra', 'Redis', 'Firebase'],
  },
  {
    title: 'Computación en la nube',
    items: [
      'Microsoft Azure',
      'Amazon Web Services (AWS)',
      'Google Cloud Platform (GCP)',
      'Azure DevOps',
      'Kubernetes',
      'Docker',
    ],
  },
  {
    title: 'Ciberseguridad',
    items: ['Kali Linux', 'Wireshark', 'Nmap', 'Metasploit', 'Burp Suite', 'Nessus', 'OpenVAS'],
  },
  {
    title: 'Sistemas operativos y administración',
    items: [
      'Windows Server',
      'Linux (Ubuntu, Debian, CentOS, Red Hat)',
      'Active Directory',
      'PowerShell',
      'Bash/Shell Script',
      'VMware',
      'Hyper-V',
    ],
  },
  {
    title: 'Redes y telecomunicaciones',
    items: ['Cisco Packet Tracer', 'Cisco IOS', 'Mikrotik', 'TCP/IP', 'DNS', 'DHCP', 'VPN', 'VLAN'],
  },
  {
    title: 'Análisis de datos e inteligencia de negocio',
    items: ['Excel avanzado', 'Power BI', 'Tableau', 'Pandas', 'NumPy', 'Apache Spark', 'Hadoop'],
  },
  {
    title: 'Inteligencia artificial y Machine Learning',
    items: ['TensorFlow', 'PyTorch', 'Scikit-learn', 'OpenAI API', 'Azure AI Services', 'LangChain'],
  },
  {
    title: 'DevOps y automatización',
    items: ['Git', 'GitHub', 'GitLab', 'Jenkins', 'Docker', 'Kubernetes', 'Ansible', 'Terraform'],
  },
  {
    title: 'Gestión de proyectos',
    items: ['Scrum', 'Kanban', 'Jira', 'Trello', 'Microsoft Project', 'Azure Boards'],
  },
  {
    title: 'Pruebas de software',
    items: ['Selenium', 'Postman', 'JUnit', 'NUnit', 'Cypress', 'SonarQube'],
  },
]

export const COMPETENCY_CATALOG = [...new Set(COMPETENCY_GROUPS.flatMap((group) => group.items))]

export const EMPLOYMENT_OPTIONS = [
  { value: 'empleado_area', label: 'Empleado en el área' },
  { value: 'empleado_otra', label: 'Empleado en otra área' },
  { value: 'independiente', label: 'Independiente' },
  { value: 'buscando', label: 'Buscando empleo' },
]

export const SECTOR_OPTIONS = [
  { value: 'software', label: 'Software' },
  { value: 'redes', label: 'Redes e infraestructura' },
  { value: 'datos', label: 'Datos' },
  { value: 'ciberseguridad', label: 'Ciberseguridad' },
  { value: 'educacion', label: 'Educación' },
  { value: 'otro', label: 'Otro' },
]

export const TECHNOLOGY_MAX = 10

export const ACADEMIC_LABELS = {
  estudiante: 'Estudiante',
  egresado: 'Egresado',
}

export function availabilityLabel(value) {
  return AVAILABILITY_OPTIONS.find((item) => item.value === value)?.label || value || ''
}

export function modalityLabel(value) {
  return WORK_MODALITY_OPTIONS.find((item) => item.value === value)?.label || value || ''
}

export function levelLabel(value) {
  return LEVEL_OPTIONS.find((item) => item.value === value)?.label || value || ''
}

export function employmentLabel(value) {
  return EMPLOYMENT_OPTIONS.find((item) => item.value === value)?.label || value || ''
}

export function sectorLabel(value) {
  return SECTOR_OPTIONS.find((item) => item.value === value)?.label || value || ''
}

export function monthFromDate(isoDate) {
  if (!isoDate) return ''
  return String(isoDate).slice(0, 7)
}

export function dateFromMonth(monthValue) {
  if (!monthValue) return null
  return `${monthValue}-01`
}

export function formatMonthRange(startDate, endDate) {
  const start = monthFromDate(startDate)
  if (!start) return ''
  if (!endDate) return `${start} — vigente`
  return `${start} — ${monthFromDate(endDate)}`
}
