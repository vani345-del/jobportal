import { MigrationInterface, QueryRunner } from 'typeorm';

export class Migration1771127123176 implements MigrationInterface {
  name = 'Migration1771127123176';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "cp"."educations" DROP CONSTRAINT "educations_resume_id_fkey"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."certifications" DROP CONSTRAINT "certifications_resume_id_fkey"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."publications" DROP CONSTRAINT "publications_resume_id_fkey"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."profile_skills" DROP CONSTRAINT "profile_skills_resume_id_fkey"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."profile_skills" DROP CONSTRAINT "profile_skills_skill_id_fkey"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."users" DROP CONSTRAINT "users_default_template_id_fkey"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."experience_skills" DROP CONSTRAINT "experience_skills_experience_id_fkey"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."experience_skills" DROP CONSTRAINT "experience_skills_skill_id_fkey"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."project_skills" DROP CONSTRAINT "project_skills_project_id_fkey"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."project_skills" DROP CONSTRAINT "project_skills_skill_id_fkey"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."publications" DROP CONSTRAINT "publications_type_check"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."user_subscriptions" DROP COLUMN "invoice_url"`,
    );
    await queryRunner.query(`ALTER TABLE "cp"."users" DROP COLUMN "about"`);
    await queryRunner.query(
      `ALTER TABLE "cp"."users" DROP CONSTRAINT "users_referral_code_key"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."users" DROP COLUMN "referral_code"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."users" DROP COLUMN "default_resume_template_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."users" DROP COLUMN "updated_on"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."users" DROP COLUMN "commission_balance"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."users" DROP COLUMN "commission_percentage"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."users" DROP COLUMN "referral_click_count"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."users" DROP COLUMN "open_remote"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."users" DROP COLUMN "is_actively_looking"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."users" DROP COLUMN "open_shifts"`,
    );
    await queryRunner.query(`ALTER TABLE "cp"."users" DROP COLUMN "gender"`);
    await queryRunner.query(
      `ALTER TABLE "cp"."users" DROP COLUMN "date_of_birth"`,
    );
    await queryRunner.query(`ALTER TABLE "cp"."users" DROP COLUMN "password"`);
    await queryRunner.query(
      `ALTER TABLE "cp"."users" DROP COLUMN "current_company_location"`,
    );
    await queryRunner.query(`ALTER TABLE "cp"."users" DROP COLUMN "city"`);
    await queryRunner.query(`ALTER TABLE "cp"."users" DROP COLUMN "state"`);
    await queryRunner.query(`ALTER TABLE "cp"."users" DROP COLUMN "country"`);
    await queryRunner.query(
      `ALTER TABLE "cp"."users" DROP COLUMN "open_to_overseas"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."users" DROP COLUMN "last_logged_in"`,
    );
    await queryRunner.query(
      `ALTER TABLE "md"."skills" DROP CONSTRAINT "skills_slug_key"`,
    );
    await queryRunner.query(`ALTER TABLE "md"."skills" DROP COLUMN "slug"`);
    await queryRunner.query(
      `ALTER TABLE "md"."skills" ADD "slug" character varying NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "md"."skills" ADD CONSTRAINT "UQ_55b7acbf80551e7fa2b5a33ed6c" UNIQUE ("slug")`,
    );
    await queryRunner.query(`ALTER TABLE "md"."skills" DROP COLUMN "name"`);
    await queryRunner.query(
      `ALTER TABLE "md"."skills" ADD "name" character varying NOT NULL`,
    );
    await queryRunner.query(`ALTER TABLE "md"."skills" DROP COLUMN "category"`);
    await queryRunner.query(
      `ALTER TABLE "md"."skills" ADD "category" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "md"."skills" ALTER COLUMN "created_on" SET DEFAULT now()`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."educations" ALTER COLUMN "resume_id" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."educations" DROP COLUMN "school_name"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."educations" ADD "school_name" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."educations" DROP COLUMN "degree"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."educations" ADD "degree" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."educations" DROP COLUMN "field_of_study"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."educations" ADD "field_of_study" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."educations" DROP COLUMN "location"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."educations" ADD "location" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."educations" ALTER COLUMN "created_on" SET DEFAULT now()`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."educations" ALTER COLUMN "updated_on" SET DEFAULT now()`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."certifications" DROP COLUMN "name"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."certifications" ADD "name" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."certifications" DROP COLUMN "issuer"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."certifications" ADD "issuer" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."certifications" DROP COLUMN "credential_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."certifications" ADD "credential_id" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."certifications" ALTER COLUMN "created_on" SET DEFAULT now()`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."certifications" ALTER COLUMN "updated_on" SET DEFAULT now()`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."publications" DROP COLUMN "type"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."publications" ADD "type" character varying NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."publications" DROP COLUMN "title"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."publications" ADD "title" character varying NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."publications" DROP COLUMN "journal"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."publications" ADD "journal" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."publications" DROP COLUMN "volume"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."publications" ADD "volume" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."publications" DROP COLUMN "issue"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."publications" ADD "issue" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."publications" ALTER COLUMN "created_on" SET DEFAULT now()`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."publications" ALTER COLUMN "updated_on" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."publications" ALTER COLUMN "updated_on" SET DEFAULT now()`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."profile_skills" ALTER COLUMN "years_experience" TYPE numeric`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."users" DROP COLUMN "github_url"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."users" ADD "github_url" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."users" DROP COLUMN "linkedin_url"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."users" ADD "linkedin_url" character varying`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_f257ed0b645bebc1d1ccf39b60" ON "cp"."experience_skills" ("experience_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_a64849a2bf26c6de97710d376e" ON "cp"."experience_skills" ("skill_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_d28a809ea4c3e5d71a5679a33b" ON "cp"."project_skills" ("project_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_903cd0ac4cc4681039d306c485" ON "cp"."project_skills" ("skill_id") `,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."educations" ADD CONSTRAINT "FK_ca3a12b3c17f1ab78da88545220" FOREIGN KEY ("resume_id") REFERENCES "cp"."resumes"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."certifications" ADD CONSTRAINT "FK_344a422c3d27624680ad97be518" FOREIGN KEY ("resume_id") REFERENCES "cp"."resumes"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."publications" ADD CONSTRAINT "FK_742c32b4c286d0b8f150bfee8a0" FOREIGN KEY ("resume_id") REFERENCES "cp"."resumes"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."profile_skills" ADD CONSTRAINT "FK_d38ab8416e29ce12b823c3b12a3" FOREIGN KEY ("resume_id") REFERENCES "cp"."resumes"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."profile_skills" ADD CONSTRAINT "FK_af54190875059c8beac9e0f33a0" FOREIGN KEY ("skill_id") REFERENCES "md"."skills"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."experience_skills" ADD CONSTRAINT "FK_f257ed0b645bebc1d1ccf39b608" FOREIGN KEY ("experience_id") REFERENCES "cp"."experiences"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."experience_skills" ADD CONSTRAINT "FK_a64849a2bf26c6de97710d376e3" FOREIGN KEY ("skill_id") REFERENCES "md"."skills"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."project_skills" ADD CONSTRAINT "FK_d28a809ea4c3e5d71a5679a33b4" FOREIGN KEY ("project_id") REFERENCES "cp"."projects"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."project_skills" ADD CONSTRAINT "FK_903cd0ac4cc4681039d306c485e" FOREIGN KEY ("skill_id") REFERENCES "md"."skills"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "cp"."project_skills" DROP CONSTRAINT "FK_903cd0ac4cc4681039d306c485e"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."project_skills" DROP CONSTRAINT "FK_d28a809ea4c3e5d71a5679a33b4"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."experience_skills" DROP CONSTRAINT "FK_a64849a2bf26c6de97710d376e3"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."experience_skills" DROP CONSTRAINT "FK_f257ed0b645bebc1d1ccf39b608"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."profile_skills" DROP CONSTRAINT "FK_af54190875059c8beac9e0f33a0"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."profile_skills" DROP CONSTRAINT "FK_d38ab8416e29ce12b823c3b12a3"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."publications" DROP CONSTRAINT "FK_742c32b4c286d0b8f150bfee8a0"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."certifications" DROP CONSTRAINT "FK_344a422c3d27624680ad97be518"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."educations" DROP CONSTRAINT "FK_ca3a12b3c17f1ab78da88545220"`,
    );
    await queryRunner.query(`DROP INDEX "cp"."IDX_903cd0ac4cc4681039d306c485"`);
    await queryRunner.query(`DROP INDEX "cp"."IDX_d28a809ea4c3e5d71a5679a33b"`);
    await queryRunner.query(`DROP INDEX "cp"."IDX_a64849a2bf26c6de97710d376e"`);
    await queryRunner.query(`DROP INDEX "cp"."IDX_f257ed0b645bebc1d1ccf39b60"`);
    await queryRunner.query(
      `ALTER TABLE "cp"."users" DROP COLUMN "linkedin_url"`,
    );
    await queryRunner.query(`ALTER TABLE "cp"."users" ADD "linkedin_url" text`);
    await queryRunner.query(
      `ALTER TABLE "cp"."users" DROP COLUMN "github_url"`,
    );
    await queryRunner.query(`ALTER TABLE "cp"."users" ADD "github_url" text`);
    await queryRunner.query(
      `ALTER TABLE "cp"."profile_skills" ALTER COLUMN "years_experience" TYPE numeric(3,1)`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."publications" ALTER COLUMN "updated_on" DROP DEFAULT`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."publications" ALTER COLUMN "updated_on" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."publications" ALTER COLUMN "created_on" SET DEFAULT (now() AT TIME ZONE 'UTC')`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."publications" DROP COLUMN "issue"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."publications" ADD "issue" character varying(40)`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."publications" DROP COLUMN "volume"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."publications" ADD "volume" character varying(40)`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."publications" DROP COLUMN "journal"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."publications" ADD "journal" character varying(240)`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."publications" DROP COLUMN "title"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."publications" ADD "title" character varying(240) NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."publications" DROP COLUMN "type"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."publications" ADD "type" character varying(30) NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."certifications" ALTER COLUMN "updated_on" DROP DEFAULT`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."certifications" ALTER COLUMN "created_on" SET DEFAULT (now() AT TIME ZONE 'UTC')`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."certifications" DROP COLUMN "credential_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."certifications" ADD "credential_id" character varying(120)`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."certifications" DROP COLUMN "issuer"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."certifications" ADD "issuer" character varying(200) NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."certifications" DROP COLUMN "name"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."certifications" ADD "name" character varying(220) NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."educations" ALTER COLUMN "updated_on" DROP DEFAULT`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."educations" ALTER COLUMN "created_on" SET DEFAULT (now() AT TIME ZONE 'UTC')`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."educations" DROP COLUMN "location"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."educations" ADD "location" character varying(200)`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."educations" DROP COLUMN "field_of_study"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."educations" ADD "field_of_study" character varying(160)`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."educations" DROP COLUMN "degree"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."educations" ADD "degree" character varying(160)`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."educations" DROP COLUMN "school_name"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."educations" ADD "school_name" character varying(200) NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."educations" ALTER COLUMN "resume_id" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "md"."skills" ALTER COLUMN "created_on" SET DEFAULT (now() AT TIME ZONE 'UTC')`,
    );
    await queryRunner.query(`ALTER TABLE "md"."skills" DROP COLUMN "category"`);
    await queryRunner.query(
      `ALTER TABLE "md"."skills" ADD "category" character varying(80)`,
    );
    await queryRunner.query(`ALTER TABLE "md"."skills" DROP COLUMN "name"`);
    await queryRunner.query(
      `ALTER TABLE "md"."skills" ADD "name" character varying(100) NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "md"."skills" DROP CONSTRAINT "UQ_55b7acbf80551e7fa2b5a33ed6c"`,
    );
    await queryRunner.query(`ALTER TABLE "md"."skills" DROP COLUMN "slug"`);
    await queryRunner.query(
      `ALTER TABLE "md"."skills" ADD "slug" character varying(100) NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "md"."skills" ADD CONSTRAINT "skills_slug_key" UNIQUE ("slug")`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."users" ADD "last_logged_in" TIMESTAMP`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."users" ADD "open_to_overseas" boolean`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."users" ADD "country" character varying(120)`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."users" ADD "state" character varying(120)`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."users" ADD "city" character varying(120)`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."users" ADD "current_company_location" character varying(200)`,
    );
    await queryRunner.query(`ALTER TABLE "cp"."users" ADD "password" text`);
    await queryRunner.query(
      `ALTER TABLE "cp"."users" ADD "date_of_birth" date`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."users" ADD "gender" character varying(10)`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."users" ADD "open_shifts" boolean DEFAULT true`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."users" ADD "is_actively_looking" boolean DEFAULT false`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."users" ADD "open_remote" boolean DEFAULT false`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."users" ADD "referral_click_count" bigint DEFAULT '0'`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."users" ADD "commission_percentage" numeric(5,2)`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."users" ADD "commission_balance" numeric(10,2) DEFAULT '0'`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."users" ADD "updated_on" TIMESTAMP DEFAULT (now() AT TIME ZONE 'UTC')`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."users" ADD "default_resume_template_id" integer`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."users" ADD "referral_code" character varying(20) DEFAULT cp.generate_referral_code(10)`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."users" ADD CONSTRAINT "users_referral_code_key" UNIQUE ("referral_code")`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."users" ADD "about" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."user_subscriptions" ADD "invoice_url" character varying(100)`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."publications" ADD CONSTRAINT "publications_type_check" CHECK (((type)::text = ANY ((ARRAY['publication'::character varying, 'patent'::character varying])::text[])))`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."project_skills" ADD CONSTRAINT "project_skills_skill_id_fkey" FOREIGN KEY ("skill_id") REFERENCES "md"."skills"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."project_skills" ADD CONSTRAINT "project_skills_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "cp"."projects"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."experience_skills" ADD CONSTRAINT "experience_skills_skill_id_fkey" FOREIGN KEY ("skill_id") REFERENCES "md"."skills"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."experience_skills" ADD CONSTRAINT "experience_skills_experience_id_fkey" FOREIGN KEY ("experience_id") REFERENCES "cp"."experiences"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."users" ADD CONSTRAINT "users_default_template_id_fkey" FOREIGN KEY ("default_resume_template_id") REFERENCES "md"."templates"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."profile_skills" ADD CONSTRAINT "profile_skills_skill_id_fkey" FOREIGN KEY ("skill_id") REFERENCES "md"."skills"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."profile_skills" ADD CONSTRAINT "profile_skills_resume_id_fkey" FOREIGN KEY ("resume_id") REFERENCES "cp"."resumes"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."publications" ADD CONSTRAINT "publications_resume_id_fkey" FOREIGN KEY ("resume_id") REFERENCES "cp"."resumes"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."certifications" ADD CONSTRAINT "certifications_resume_id_fkey" FOREIGN KEY ("resume_id") REFERENCES "cp"."resumes"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cp"."educations" ADD CONSTRAINT "educations_resume_id_fkey" FOREIGN KEY ("resume_id") REFERENCES "cp"."resumes"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }
}
