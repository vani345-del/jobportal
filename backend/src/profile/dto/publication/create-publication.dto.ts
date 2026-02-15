export class CreatePublicationDto {
    type?: string;
    title: string;
    authors?: string;
    journal?: string;
    volume?: string;
    issue?: string;
    issue_date?: string; // ISO date string
    url?: string;
    abstract?: string;
}
