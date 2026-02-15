export class CreateCertificationDto {
    name: string;
    issuer: string;
    issue_date: string; // ISO date string
    expiry_date?: string; // ISO date string
    credential_id?: string;
    credential_url?: string;
}
