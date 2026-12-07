declare module './jobs/sectorCatalogPart1' {
  import { JobListing } from '@/types';
  export const SECTOR_JOBS_PART_1: JobListing[];
}
declare module './jobs/sectorCatalogPart2' {
  import { JobListing } from '@/types';
  export const SECTOR_JOBS_PART_2: JobListing[];
}
declare module './jobs/sectorCatalogPart3' {
  import { JobListing } from '@/types';
  export const SECTOR_JOBS_PART_3: JobListing[];
}
declare module './jobs/sectorCatalogPart4' {
  import { JobListing } from '@/types';
  export const SECTOR_JOBS_PART_4: JobListing[];
}
declare module './resumeTaxonomy' {
  export const SKILL_TAXONOMY: {
    label: string;
    aliases: string[];
    industry: string;
  }[];
  export const QUALIFICATION_PATTERNS: {
    label: string;
    regex: RegExp;
  }[];
  export const INTEREST_SIGNALS: {
    label: string;
    aliases: string[];
    industry: string;
  }[];
  export const SAMPLE_RESUMES: {
    id: string;
    label: string;
    fileName: string;
    text: string;
  }[];
}
