import { JobListing } from '@/types';
import { SECTOR_JOBS_PART_1 } from './jobs/sectorCatalogPart1';
import { SECTOR_JOBS_PART_2 } from './jobs/sectorCatalogPart2';
import { SECTOR_JOBS_PART_3 } from './jobs/sectorCatalogPart3';
import { SECTOR_JOBS_PART_4 } from './jobs/sectorCatalogPart4';

export const JOB_INDUSTRIES = [
  'All Industries',
  'IT & Software',
  'Healthcare',
  'Education',
  'Finance',
  'Engineering',
  'Sales',
  'Marketing',
  'Government',
  'Administration',
  'Human Resources',
  'Design & Creative',
  'Legal & Compliance',
  'Supply Chain & Logistics',
  'Banking & Insurance',
  'Manufacturing & Quality',
  'Construction & Real Estate',
  'Hospitality & Tourism',
  'Retail & E-Commerce',
  'Media & Communications',
  'Pharma & Biotechnology',
  'Other Sectors',
] as const;

export const WORK_MODE_FILTERS = [
  'All',
  'Recommended',
  'Remote',
  'Hybrid',
  'Full-time',
  'Saved',
  'Applied',
] as const;

export const INITIAL_JOBS: JobListing[] = [
  ...SECTOR_JOBS_PART_1,
  ...SECTOR_JOBS_PART_2,
  ...SECTOR_JOBS_PART_3,
  ...SECTOR_JOBS_PART_4,
];
