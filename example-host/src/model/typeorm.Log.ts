import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity({ name: 'logs' })
export class LogEntity {
 @PrimaryGeneratedColumn('uuid')
 id;

 @Column()
 appName;

 @Column({ nullable: true })
 type;

 @Column({ nullable: true })
 method;

 @Column({ nullable: true })
 url;

 @Column({ type: 'integer', nullable: true })
 statusCode;

 @Column({ type: 'float', nullable: true })
 duration;

 @Column({ type: 'timestamptz', nullable: true })
 timestamp;

 @Column({ type: 'jsonb', nullable: true })
 request;

 @Column({ type: 'jsonb', nullable: true })
 response;

 @Column({ nullable: true })
 message;

 @Column({ type: 'text', nullable: true })
 stack;
}
