import { nowIso } from './config.js';

/**
 * Seed content mirrors the verified public portfolio exactly.
 * Only factual, already-published material is inserted here.
 */
export function seedDatabase(db) {
    const ts = nowIso();
    const insert = (sql, params) => db.prepare(sql).run(...params);

    db.exec('BEGIN');
    try {
        insert(
            `INSERT INTO profile (id, display_name, first_name, last_name, title, roles, tagline, location, coordinates, email, summary, avatar, updated_at)
             VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                'Rony Ahmed', 'Rony', 'Ahmed',
                'Cybersecurity Specialist',
                'Cybersecurity Specialist|Penetration Tester|CTF Player|Web Security Researcher',
                'I test web applications, document real vulnerabilities, and turn findings into practical security improvements. Based in Dhaka, Bangladesh.',
                'Dhaka, Bangladesh', '23.8103° N / 90.4125° E',
                'roniahmed5558@gmail.com',
                "I'm a cybersecurity practitioner based in Dhaka, Bangladesh. My work sits at the intersection of security research, ethical hacking, and clear reporting — from hunting bugs to publishing CVE records and working through CTF challenges.",
                'assets/images/roni-ahmed-480.jpg', ts,
            ],
        );

        const settings = {
            meta_title: 'Rony Ahmed — Cybersecurity Specialist, Penetration Tester & CTF Player',
            meta_description: 'Rony Ahmed is a cybersecurity specialist in Dhaka, Bangladesh, focused on web application security, penetration testing, vulnerability research, and CTF challenges. Published CVE researcher and CTF player.',
            meta_keywords: 'Rony Ahmed, cybersecurity, penetration tester, bug bounty, CTF player, web security, vulnerability research, CVE, Dhaka, Bangladesh',
            site_visible: '1',
            hero_eyebrow_suffix: 'Portfolio 2026',
            hero_caption: 'Dhaka / BD — 23.8103° N, 90.4125° E',
            hero_cta_primary_label: 'Start a conversation',
            hero_cta_primary_href: '#contact',
            hero_cta_secondary_label: 'Explore profile',
            hero_cta_secondary_href: '#about',
            hero_badge: 'Focus / Web Security',
            hero_portrait_caption: 'Profile / 01',
            about_secondary: "I'm currently a CTF player with CyberRookie and a Student Ambassador at BLACKBOX.AI. I use TryHackMe and Hack The Box labs to keep my testing sharp, and I document the process behind each finding.",
            about_note: 'Evidence over claims. Scope, reproduce, document, disclose.',
            dossier_activity: 'CTF Player / CyberRookie',
            dossier_platforms: 'TryHackMe · Hack The Box',
            summary_focus_title: 'Web Application Security',
            summary_focus_heading: 'Web application security',
            summary_focus_body: 'Access control, authentication flows, file upload paths, and the reporting that turns a finding into a fix.',
            summary_method_title: 'Reproduce before reporting',
            summary_method_body: 'Scope the target, reproduce in a lab, capture evidence, write a clear report, and disclose responsibly.',
            summary_current_title: 'Research and competition',
            summary_current_body: 'CTF player at CyberRookie, Student Ambassador at BLACKBOX.AI, and independent security researcher.',
            cv_updated: 'December 2026',
            cv_heading: 'Security work,<br>documented.',
            cv_intro: 'Download the current CV for a concise summary of my security experience, public research, certifications, and education. The PDF is generated from the same verified content used on this page.',
            cv_format: 'PDF · A4',
            cv_focus: 'Web application security',
            certifications_note: 'Certificate images and credential IDs are available on request. No unverified credential IDs are published here.',
            education_note: 'Academic documents are available on request.',
            platform_note: 'private or unverified platform profiles are not listed. The TryHackMe profile is public; the Hack The Box profile link will be added once it is published.',
            research_method: 'testing is performed in disposable local labs or within authorized scope. Findings are documented with reproduction steps and evidence, and vendor contact is recorded where applicable. No live third-party system is tested without permission.',
            research_practice_title: 'Security research practice',
            research_practice_lead: 'Reproduction, evidence, and disclosure — with a preference for local labs and authorized scope.',
            disclosure_note: 'no reward or bug-bounty hall-of-fame placement is claimed without a public source. This page lists public CVE credits and published research only.',
            hall_note: 'no bug bounty reward or Hall of Fame placement is claimed without a public source. CVE credits above are linked to the primary records.',
            ctf_note: 'rankings are public scoreboard values and may change after this page is updated. Profile links point to the live record.',
            footer_note: 'Cybersecurity specialist based in Dhaka, Bangladesh.',
            contact_lead: 'Open to security roles, research collaborations, and CTF teams. The fastest way to reach me is email.',
            contact_note: 'Dhaka, Bangladesh · UTC+6 · Email is the fastest route.',
            cv_page_url: '/cv.html',
            cv_paper_location: 'Dhaka, BD',
        };
        for (const [key, value] of Object.entries(settings)) insert('INSERT INTO settings (key, value) VALUES (?, ?)', [key, value]);

        // [key, nav, eyebrow, title, accent, lead, sort]
        const sections = [
            ['about', 'About', 'About', 'Curiosity, applied to', 'security.', "I'm building a career in cybersecurity with a focus on web application security, penetration testing, and vulnerability research. I learn by testing real systems and documenting what I find.", 0],
            ['skills', 'Skills', 'Skills', 'A toolkit built for', 'the field.', 'Web application security, penetration testing, reconnaissance, and the systems and tools behind them.', 1],
            ['experience', 'Experience', 'Experience', "Where I'm", 'working now.', 'Current roles, independent research, and ongoing security practice.', 2],
            ['projects', 'Projects', 'Projects', 'Selected work,', 'documented.', 'Public repositories and research artifacts, with source links and the details that matter.', 3],
            ['cv', 'CV', 'CV / Resume', 'The full', 'record.', 'A concise, print-ready CV covering experience, research, certifications, and education.', 4],
            ['research', 'Research', 'Research', 'Evidence over', 'claims.', 'Public CVE records and security research. Every finding links to a primary source.', 5],
            ['bug-bounty', 'Bug Bounty', 'Bug Bounty', 'Testing within scope.', 'Reporting with evidence.', 'Bug bounty and responsible disclosure work, with public records where available.', 6],
            ['hall-of-fame', 'Hall of Fame', 'Hall of Fame', 'Public recognition,', 'with receipts.', 'CVE credits and public acknowledgements. Bug-bounty hall-of-fame entries are added only when a program publishes them.', 7],
            ['ctf', 'CTF', 'CTF', 'Competition, measured in', 'results.', 'Public CTF results and team activity. Rankings are snapshots and may change.', 8],
            ['certifications', 'Certifications', 'Certifications', 'Credentials and', 'training.', 'Completed certifications across penetration testing, web security, and red team operations.', 9],
            ['education', 'Education', 'Education', 'The foundation', 'behind the work.', 'Academic background in computer science and engineering.', 10],
            ['platforms', 'Platforms', 'Platforms', 'Practice, measured in', 'labs.', 'Hands-on platforms used for continuous practice, CTFs, and web security labs.', 11],
        ];
        for (const [key, nav, eyebrow, title, accent, lead, sort] of sections) {
            insert('INSERT INTO sections (key, nav_label, eyebrow, title, accent, lead, sort, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [key, nav, eyebrow, title, accent, lead, sort, 'published']);
        }

        const skills = [
            ['Web Application Security', 'Web Application Security|Access Control|Authentication Flows|File Upload Security|Security Reporting', 0, 0],
            ['Penetration Testing', 'Web Application Penetration Testing|Manual Testing|Exploit Validation|Responsible Disclosure|Remediation Notes', 0, 1],
            ['Reconnaissance', 'Subdomain Enumeration|HTTP Probing|Attack Surface Mapping|OSINT', 0, 2],
            ['Vulnerability Assessment', 'Vulnerability Assessment|Risk Rating|Evidence Collection|Reproduction Steps', 0, 3],
            ['Security Tools', 'Burp Suite|Nmap|Nuclei|Subfinder|HTTPx|Git / GitHub', 0, 4],
            ['Programming & Scripting', 'Python|JavaScript|HTML|CSS', 0, 5],
            ['Linux & Networking', 'Linux|Networking|Windows|TCP/IP|DNS|HTTP', 1, 6],
        ];
        for (const [cat, items, wide, sort] of skills) insert('INSERT INTO skills (category, items, wide, sort) VALUES (?, ?, ?, ?)', [cat, items, wide, sort]);

        const experience = [
            ['2026 — Present', 'Independent Security Research', 'CVE & vulnerability research', 'Published three CVEs through VulDB: two BKWLD Decoy issues (authorization policy and Redactor upload) and a Headless CMS REST API information disclosure.', 'CVE|Web Security|Disclosure', 'Research ↗|#research\nLatest CVE ↗|https://www.cve.org/CVERecord?id=CVE-2026-121509', 0],
            ['Oct 2025 — Present', 'CyberRookie', 'CTF Player', 'Competing in jeopardy-style CTFs with the CyberRookie team across OSINT, web, and miscellaneous challenges.', 'CTF|OSINT|Web', 'Team profile ↗|https://ctftime.org/team/372632', 1],
            ['Aug 2024 — Present', 'BLACKBOX.AI', 'Student Ambassador', 'Student ambassador program focused on community and developer engagement.', 'Community|Developer Relations', '', 2],
            ['Jan 2024 — Present', 'Bug Bounty & Pentesting', 'Web application security testing', 'Scoped web application testing, reconnaissance, manual validation, and clear reporting.', 'Web Security|Recon|Reporting', 'Disclosure record ↗|#bug-bounty', 3],
        ];
        for (const [range, title, role, desc, tags, links, sort] of experience) {
            insert('INSERT INTO experience (date_range, title, role, description, tags, links, sort) VALUES (?, ?, ?, ?, ?, ?, ?)', [range, title, role, desc, tags, links, sort]);
        }

        const projects = [
            ['Portfolio / Web', 'Live', 'Rony Ahmed — Portfolio', 'A responsive security portfolio built with semantic HTML, modern CSS, and vanilla JavaScript. Includes motion, mobile navigation, contact flow, and a print-ready CV.', 'Responsive desktop and mobile layout|Accessible navigation and focus states|Scroll reveal and reduced-motion support|Print-ready CV and PDF download', 'HTML|CSS|JavaScript', 'GitHub ↗|https://github.com/solo506/portfolio\nLive site ↗|https://portfolio-lovat-ten-11.vercel.app/', null, 0],
            ['CVE research / PHP', 'Published', 'BKWLD Decoy — CVE-2026-116471', "Public research repository documenting an improper privilege management flaw in BKWLD Decoy's authorization policy (up to 5.11.1).", 'CVE record and disclosure timeline|Reproduction details and public PoC|Vendor contact and coordinated disclosure|CVSS 3.1: 4.3 (Medium)', 'PHP|Laravel|Security Research', 'GitHub ↗|https://github.com/solo506/bkwld-decoy-cve-2026-116471\nNVD ↗|https://nvd.nist.gov/vuln/detail/CVE-2026-116471', null, 1],
            ['CVE research / PHP', 'Published', 'BKWLD Decoy — CVE-2026-138430', 'Research repository for an unrestricted upload in the Redactor endpoint that can place executable PHP under the web root.', 'Upload path and extension analysis|Impact analysis and reproduction|CVE record and public report|CVSS 3.1: 6.3 (Medium)', 'PHP|Laravel|File Upload', 'GitHub ↗|https://github.com/solo506/BKWLD-Decoy-Unauthenticated-PHP-Code-Execution\nNVD ↗|https://nvd.nist.gov/vuln/detail/CVE-2026-138430', null, 2],
            ['CVE research / WordPress', 'Published', 'Headless CMS — CVE-2026-121509', 'Public record for an unauthenticated REST API information disclosure in the Headless CMS WordPress plugin (2.0.0–2.0.4).', 'Unauthenticated REST API access|Draft, private, and future post disclosure|CVE record and public exploit|CVSS 3.1: 5.3 (Medium)', 'WordPress|PHP|REST API', 'NVD ↗|https://nvd.nist.gov/vuln/detail/CVE-2026-121509\nCVE.org ↗|https://www.cve.org/CVERecord?id=CVE-2026-121509\nVulDB ↗|https://vuldb.com/vuln/430285', null, 3],
        ];
        for (const [kicker, badge, title, desc, features, tech, links, image, sort] of projects) {
            insert('INSERT INTO projects (kicker, badge, title, description, features, tech, links, image, sort) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', [kicker, badge, title, desc, features, tech, links, image, sort]);
        }

        const vulns = [
            ['CVE-2026-116471', 'BKWLD Decoy — Authorization Policy', 'BKWLD Decoy', 'BKWLD Decoy up to 5.11.1', 'BKWLD Decoy ≤ 5.11.1 · Policy.php · Improper privilege management', 'Improper privilege management', 'Medium · 4.3', 'medium', 'Medium · CVSS 3.1 4.3 / CVSS 4.0 5.3', 'The role argument in the authorization policy can be manipulated, altering privilege handling. The vendor was contacted; no response was received, and a public exploit is available.', '2026-10-26', 'VulDB CNA', 'NVD ↗|https://nvd.nist.gov/vuln/detail/CVE-2026-116471\nCVE.org ↗|https://www.cve.org/CVERecord?id=CVE-2026-116471\nGitHub ↗|https://github.com/solo506/bkwld-decoy-cve-2026-116471', 0, 0],
            ['CVE-2026-138430', 'BKWLD Decoy — Redactor Upload', 'BKWLD Decoy', 'BKWLD Decoy up to 5.11.1', 'BKWLD Decoy ≤ 5.11.1 · Redactor.php · CWE-434', 'Unrestricted upload (CWE-434)', 'Medium · 6.3', 'medium', 'Medium · CVSS 3.1 6.3 / CVSS 4.0 5.3', 'The Redactor upload endpoint passes files to storage without validating extension or content. With uploads under the web root, an authenticated upload can become executable PHP.', '2026-11-30', 'VulDB CNA', 'NVD ↗|https://nvd.nist.gov/vuln/detail/CVE-2026-138430\nCVE.org ↗|https://www.cve.org/CVERecord?id=CVE-2026-138430\nGitHub ↗|https://github.com/solo506/BKWLD-Decoy-Unauthenticated-PHP-Code-Execution', 0, 1],
            ['CVE-2026-121509', 'Headless CMS Plugin — REST API Disclosure', 'Headless CMS Plugin', 'Headless CMS Plugin 2.0.0–2.0.4', 'Headless CMS Plugin 2.0.0–2.0.4 · WordPress · CWE-200 / CWE-284', 'Information disclosure / improper access control', 'Medium · 5.3', 'medium', 'Medium · CVSS 3.1 5.3 / CVSS 4.0 6.9 base', 'The unauthenticated /wp-json/rae/v1/post endpoint accepts post_id or post_slug and returns content for draft, private, and future posts. The vendor was contacted; no response was received, and a public exploit is available.', '2026-11-03', 'VulDB CNA', 'NVD ↗|https://nvd.nist.gov/vuln/detail/CVE-2026-121509\nCVE.org ↗|https://www.cve.org/CVERecord?id=CVE-2026-121509\nVulDB ↗|https://vuldb.com/vuln/430285', 1, 2],
        ];
        for (const [cve, title, product, affected, subtitle, category, sev, sevClass, sevDetail, summary, date, cna, links, wide, sort] of vulns) {
            insert(
                `INSERT INTO vulnerabilities (cve_id, title, product, affected, subtitle, category, severity_label, severity_class, severity_detail, summary, disclosure_date, cna, links, wide, sort)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [cve, title, product, affected, subtitle, category, sev, sevClass, sevDetail, summary, date, cna, links, wide, sort],
            );
        }

        const bounty = [
            ['BKWLD / Decoy', 'Authorization policy', 'Improper privilege management', 'Reported through VulDB and published as CVE-2026-116471. The vendor was contacted; no response was received.', '2026-10-26', 'Authorized research / local lab', 'CVE reporter credit', '01', 'Public CVE', 'NVD record ↗|https://nvd.nist.gov/vuln/detail/CVE-2026-116471\nCVE.org ↗|https://www.cve.org/CVERecord?id=CVE-2026-116471', 0, 0],
            ['BKWLD / Decoy', 'Redactor upload', 'Unrestricted file upload', 'Published as CVE-2026-138430. The report documents the upload path, impact, and remediation notes.', '2026-11-30', 'Authorized research / local lab', 'CVE reporter credit', '02', 'Public CVE', 'NVD record ↗|https://nvd.nist.gov/vuln/detail/CVE-2026-138430\nCVE.org ↗|https://www.cve.org/CVERecord?id=CVE-2026-138430', 0, 1],
            ['Headless CMS / WordPress', 'REST API disclosure', 'Information disclosure', "Published as CVE-2026-121509. The record documents unauthenticated access to draft, private, and future post content through the plugin's REST API.", '2026-11-03', 'Authorized research', 'CVE reporter credit', '03', 'Public CVE', 'NVD record ↗|https://nvd.nist.gov/vuln/detail/CVE-2026-121509\nCVE.org ↗|https://www.cve.org/CVERecord?id=CVE-2026-121509\nVulDB ↗|https://vuldb.com/vuln/430285', 1, 2],
        ];
        for (const row of bounty) {
            insert(
                `INSERT INTO bug_bounty (organization, title, category, description, entry_date, scope, recognition, seal, status_label, links, wide, sort)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                row,
            );
        }

        const hall = [
            ['VulDB CNA', 'CVE-2026-116471', 'Publicly credited as the reporter in the CVE record for the BKWLD Decoy authorization policy issue.', '2026-10-26', 'VulDB / BKWLD', 'CVE reporter credit', 'CVE.org / NVD', 'Reporter credit', 'CVE.org record ↗|https://www.cve.org/CVERecord?id=CVE-2026-116471\nNVD ↗|https://nvd.nist.gov/vuln/detail/CVE-2026-116471', null, 0, 0],
            ['VulDB CNA', 'CVE-2026-138430', 'Publicly credited as the reporter in the CVE record for the BKWLD Decoy Redactor upload issue.', '2026-11-30', 'VulDB / BKWLD', 'CVE reporter credit', 'CVE.org / NVD', 'Reporter credit', 'CVE.org record ↗|https://www.cve.org/CVERecord?id=CVE-2026-138430\nNVD ↗|https://nvd.nist.gov/vuln/detail/CVE-2026-138430', null, 0, 1],
            ['VulDB CNA', 'CVE-2026-121509', 'Publicly credited as the reporter in the CVE record for the Headless CMS Plugin REST API information disclosure.', '2026-11-03', 'VulDB / Headless CMS', 'CVE reporter credit', 'CVE.org / NVD', 'Reporter credit', 'CVE.org record ↗|https://www.cve.org/CVERecord?id=CVE-2026-121509\nNVD ↗|https://nvd.nist.gov/vuln/detail/CVE-2026-121509\nVulDB ↗|https://vuldb.com/vuln/430285', null, 1, 2],
        ];
        for (const [org, title, desc, date, metaOrg, metaRec, record, recognition, links, image, wide, sort] of hall) {
            insert(
                `INSERT INTO hall_of_fame (organization, title, description, entry_date, meta_org, meta_recognition, record, recognition, links, image, wide, sort)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [org, title, desc, date, metaOrg, metaRec, record, recognition, links, image, wide, sort],
            );
        }

        const ctf = [
            ['412th', 'Individual', 'OSINT Industries CTF', 'ctf.osint.industries', '142 points across nine OSINT and GEOINT challenges.', 'Ranking:412th|Platform:OSINT Industries|Date:2026|Result:142 points / 9 solves', 'Profile ↗', 'https://ctf.osint.industries/users/10199', 0],
            ['258th', 'Team', 'CyberRookie', 'CTFtime', "Active CTF player with CyberRookie; the team's 2026 overall rating place is 258th.", 'Ranking:258th (team)|Team:CyberRookie|Date:2025 — Present|Result:262.831 rating points', 'Team profile ↗', 'https://ctftime.org/team/372632', 1],
        ];
        for (const [rank, badge, title, platform, desc, meta, label, url, sort] of ctf) {
            insert('INSERT INTO ctf (rank, badge, title, platform, description, meta, link_label, link_url, sort) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', [rank, badge, title, platform, desc, meta, label, url, sort]);
        }

        const certs = [
            ['Learning path', 'Junior Penetration Tester', 'TryHackMe', null, null, 0],
            ['Professional certificate', 'Web Pentesting Essentials', null, null, null, 1],
            ['Course certificate', 'Be A White Hat Hacker and Pen Tester', 'Eduonix Learning Solutions', null, null, 2],
            ['Practical certification', 'CRTA — Certified Red Team Analyst', 'CyberWarfare Labs', null, null, 3],
        ];
        for (const row of certs) insert('INSERT INTO certifications (cert_type, title, issuer, image, credential_url, sort) VALUES (?, ?, ?, ?, ?, ?)', row);

        const education = [
            ['Borak Polytechnic Institute', 'Diploma in Computer Science & Engineering', 'Diploma', 0],
            ['City University', 'BSc in CSC (Computer Science)', 'Undergraduate', 1],
            ['Dhamrai Harding School', 'Secondary Education', 'School', 2],
        ];
        for (const row of education) insert('INSERT INTO education (institution, qualification, edu_type, sort) VALUES (?, ?, ?, ?)', row);

        const socials = [
            ['GitHub', 'github.com/solo506', 'https://github.com/solo506', 'social', 0],
            ['LinkedIn', 'in/ronyahmed-solox01', 'https://www.linkedin.com/in/ronyahmed-solox01', 'social', 1],
            ['TryHackMe', 'tryhackme.com/p/Solox01', 'https://tryhackme.com/p/Solox01', 'social', 2],
            ['CTFtime', 'CyberRookie / team 372632', 'https://ctftime.org/team/372632', 'contact', 3],
        ];
        for (const [label, value, url, group, sort] of socials) {
            insert('INSERT INTO social_links (label, value, url, group_name, sort) VALUES (?, ?, ?, ?, ?)', [label, value, url, group, sort]);
        }

        const platforms = [
            ['TryHackMe', 'Public profile', 'Hands-on rooms and learning paths across web exploitation, networking, and privilege escalation. Profile: Solox01.', 'Junior Penetration Tester|Web security labs', 'https://tryhackme.com/p/Solox01', 'View profile ↗', 0],
            ['Hack The Box', 'Platform', 'Active labs and machines for practical penetration testing. A public HTB profile link will be added when available.', 'Labs & machines|Web & network', 'https://www.hackthebox.com/', 'Visit platform ↗', 1],
        ];
        for (const row of platforms) {
            insert('INSERT INTO platforms (label, badge, description, stats, url, link_label, sort) VALUES (?, ?, ?, ?, ?, ?, ?)', row);
        }

        const stats = [
            ['CVE credits', '3', 0],
            ['Certifications', '4', 1],
            ['Public CTF results', '2', 2],
        ];
        for (const row of stats) insert('INSERT INTO stats (label, value, sort) VALUES (?, ?, ?)', row);

        db.exec('COMMIT');
    } catch (error) {
        db.exec('ROLLBACK');
        throw error;
    }
}
