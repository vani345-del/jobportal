export interface Skill {
    id: number;
    name: string;
    slug: string;
    category?: string;
}

export interface ProfileSkill {
    id: number;
    skillId: number;
    skill: Skill;
    proficiency?: string;
    yearsExperience?: number;
    lastUsedYear?: number;
}
