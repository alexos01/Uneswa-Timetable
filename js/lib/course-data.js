// Made by scripts/calendar-courses.mjs from the UNESWA Calendar 2023/2024. Do not edit by hand.
// Each line: code|title|lecture hours|practical hours|credits|page of the PDF|prerequisites
// Credits such as 3/4 mean the Calendar gives different credits in different programmes.
export const CALENDAR_EDITION = "2023/2024";
export const CALENDAR_URL = "https://www.uneswa.ac.sz/wp-content/uploads/2025/04/CALENDAR-2023-TO-2024.pdf";
export const COURSE_ROWS = `
ABE101|Agricultural Engineering Principles|3|2|3.7|106|
ABE102|Physics|3|2|3.7|107|
ABE104|Engineering Mathematics|3|2|3.7|107|
ABE105|Calculus|2|3|3|106|
ABE201|Agro-Climatology|2|2|2.7|107|
ABE202|Farm Mechanisation|2|3|3|107|
ABE203|Engineering Drawing|2|3|3|107|
ABE204|Workshop Technology|2|3|3|107|
ABE205|Farm Power|2|2|2.7|107|
ABE206|Farm Buildings and Structures|2|3|3|107|
ABE207|Land Surveying|2|3|3|107|
ABE208|Principles of Farm Mechanisation|2|2|2.7|110|
ABE210|Remote Sensing and GIS|2|2|2.7|107|
ABE212|Hydrology and Hydraulics|2|3|3|107|
ABE213|Soil Mechanics|2|2|2.7|107|
ABE214|Soil and Water Conservation|2|2|2.7|109|
ABE303|Irrigation Principles|3|2|3.7|107|
ABE307|Research Methods|2|2|2.7|107|
ABE309|Post-harvest Technology|2|2|2.7|111|
ABE311|Land Resources Planning and Conservation|2|3|3|107|ABE207
ABE402|Irrigation Design and Management|3|2|3.7|107|ABE303
ABE403|Seminar|0|2|0.7|107|
ABE406|Sanitation and Waste Management|3|2|3.7|107|
ABE407|Natural Resources Management|3|2|3.7|107|
ABE408|Crop Processing and Storage|3|2|3.7|107|
ABE409|Conservation and Sustainable Development|2|2|2.7|107|
ABE410|Farm Machinery Management|2|3|3|107|ABE205
ABE411|Field and Farmstead Energy|2|2|2.7|107|
ABE413|Community Water Supply|3|2|3.7|107|
ABE421|Applied Entrepreneurship|0|3|2|107|AEM309
ABE499|Research Project|0|3|2|107|ABE307
ABE601|GIS and Spatial Analysis|3|2|4.3|533|
ABE602|Intergrated Water Resources Management|2|2|3.3|535|
ABE604|Land Resources Management|2|2|3.3|536|
ABE606|Impact Assessment of Agricultural Projects|2|2|3.3|536|
ABE608|Research Techniques in Agricultural Biosystems Engineering|2|0|2|536|
ABE632|Agricultural and Farm Waste Management|2|2|3.3|537|
ABE634|Drainage and Waste Water Management|2|2|3.3|537|
ABE690|Seminar|0|2|1.3|535|
ACF111|Introduction to Financial Accounting I|3|0|3|121|
ACF112|Introduction to Financial Accounting II|3|0|3|121|
ACF114|Principles of Finance|3|0|3|121|
ACF211|Intermediate Financial Accounting I|3|0|3|121|
ACF212|Intermediate Financial Accounting II|3|0|3|122|
ACF213|Introduction to Cost and Management Accounting|3|0|3|121|
ACF302|Accounting Information System|3|3|4|122|
ACF311|Advanced Financial Accounting I|3|0|3|122|
ACF312|Financial Reporting and Analysis|3|0|3|122|
ACF313|Financial Institutions and Markets|3|0|3|122|
ACF314|Intermediate Management Accounting|3|0|3|122|
ACF315|Introduction to Taxation|3|0|3|122|
ACF316|Principles of Auditing|3|0|3|122|
ACF317|Investment Analysis and Portfolio Management|3|0|3|122|
ACF318|Corporate Finance I|3|0|3|122|
ACF319|Intermediate Corporate Finance|3|0|3|122|
ACF320|Taxation Applications|2|3|3|122|
ACF331|Personal Finance and Investment|3|0|3|124|
ACF408|Accounting for Lawyers|3|0|3|396|
ACF409|Accounting for Lawyers|3|0|3|124|
ACF411|International Accounting|3|0|3|122|
ACF412|Advanced Financial Accounting II|3|0|3|122|
ACF413|Advanced Management Accounting I|3|0|3|122|
ACF414|Advanced Management Accounting II|3|0|3|122|
ACF415|Auditing I|3|0|3|122|
ACF416|Auditing II|3|0|3|122|
ACF417|Corporate Finance II|3|0|3|122|
ACF418|Advanced Corporate Finance|3|0|3|122|
ACF419|Risk Management|3|0|3|122|
ACF431|Carbon Accounting|3|0|3|124|
ACF432|Public Finance and Expenditure|3|0|3|124|
ACF451|Internship Training|0|6|2|122|
ACF499|Research Project|0|6|2|122|
ACF521|Law for Tax Practitioners|3|0|3|124|
ACF522|Strategic Tax Planning|3|0|3|125|
ACF523|Accounting for Tax Practitioners|3|1|3.3|124|
ACF524|Tax Audit and Investigations|3|2|3.7|125|
ACF525|Income Taxation I|3|2|3.7|124|
ACF526|Income Taxation II|3|2|3.7|125|
ACF527|Seminar in Taxation|0|3|2|124|
ACF528|International Taxation|3|0|3|125|
ACF529|Principles of Tax Administration and Ethics|3|0|3|124|
ACF530|Indirect Taxation|3|0|3|125|
ACF531|Research Methodology|3|0|3|124|
ACF532|Mini-Research Project in Taxation|0|3|2|125|
ACF603|Corporate Finance and Investment|2|0|2|515|
ACF607|Managerial Economics|2|0|2|515|
ACF608|International Econ. & Trade|2|0|2|515|
ACF621|Financial Accounting|2|0|2|515|
ACF622|Managerial Accounting|2|0|2|515|
ACF624|Investment Analysis and Portfolio Management|2|0|2|515|
ACF631|Advanced Corporate Reporting|2|0|2|516|
ACF632|Advanced Auditing|2|0|2|516|
ACF633|International Finance|2|0|2|516|
ACF634|Advanced Management Accounting|2|0|2|516|
ACF636|Taxes and Business Decisions|2|0|2|516|
ACF641|Global Investments|2|0|2|517|
ACF643|Advanced Corporate Finance|2|0|2|516|
ACF644|Risk Management and Derivatives|2|0|2|517|
ACF646|Financing of Risk|2|0|2|517|
ACF648|Advanced Corporate Finance and Corporate Valuation|2|0|2|517|
ACS102|Academic Communication Skills: English for Academic Purposes|2|2|2.2|356|
ACS111|Academic Communication Skills: English for Academic Purposes|2|2|2.2|106|
ACS112|Academic Communication Skills: English for Specific Purposes|2|2|2.2|107|
ACS211|Advanced Reading Skills|3|0|3|271|
ACS212|Advanced Writing Skills|3|0|3|271|
ACS213|Topics in Business Communication|3|0|3|271|
ACS214|Discipline Specific Language|3|0|3|271|
ACS215|Functional Grammar|3|0|3|271|
ACS216|Computer Assisted Language Learning|3|0|3|271|
ACS217|Advanced Speaking Skills|3|0|3|271|
ACS218|Introduction to Project Writing|3|0|3|271|
AED101|History& Philosophy of Adult Education|3|0|3|144|
AED102|Learning Materials Design & Development|3|0|3|145|
AED103|Information & Communication Technologies in Adult Education|3|0|3|144|
AED104|Educational Communication|3|0|3|145|
AED105|Programme Management I|3|0|3|144|
AED106|Programme Management II|3|0|3|145|
AED108|Human Communication|3|0|3|145|
AED109|Psychology & Sociology of Adult Learning|3|0|3|144|
AED110|Adult Education & Development|3|0|3|145|
AED111|Practical in a Relevant Field I|0|2|0.7|144|
AED112|Organisational & Human Communication|3|3|4|147|
AED114|Psychology of Adult Education II|3|0|3|147|
AED116|Co-operative Education II|3|3|4|147|
AED118|Information Communication Technologies for Adult Education Practitioners|3|3|4|147|
AED121|Psychology of Adult Education I|3|3|4|147|
AED123|Communication & Human Relations|3|3|4|147|
AED125|Philosophy of Adult Education|3|0|3|147|
AED127|Co-operative Education I|3|3|4|147|
AED130|Introduction to Organisational Theory & Management II|3|0|3|212|
AED131|Social Psychology of Adult Learning I|3|0|3|212|
AED132|Introduction to Design|3|0|3|212|
AED133|Introduction to Organisational Theory & Management I|3|0|3|212|
AED134|Philosophy of Adult Education I|3|0|3|212|
AED135|Alternative Instructional Methods in Adult Education|1|3|2|212|
AED136|Human & Organisational Communication II|3|0|3|212|
AED137|Human & Organisational Communication I|3|0|3|212|
AED138|Practicals in a Special Field I|0|3|1|212|
AED140|Adult Education & National Development I|3|0|3|212|
AED201|Introduction to Research & Evaluation|3|0|3|147|
AED202|Research Design & Techniques|3|0|3|147|
AED203|Organisation & Management of Distance Education & Open Learning|3|3|4|147|
AED204|Writing Research Proposals|3|3|4|147|
AED205|Introduction to Instructional Design|3|3|4|147|
AED206|Adult Education & Development|3|3|4|147|
AED207|Practical in a Special Field I|0|3|1|147|
AED208|Rural Extension Methods|3|0|3|147|
AED209|Methods & Materials|3|3|4|147|
AED210|Introduction to Management|3|0|3|147|
AED211|Business Communication in Adult Education|3|0|3|147|
AED212|Practical in a Special Field II|0|3|1|147|
AED213|Social Psychology of Adult Learning II|3|0|3|212|
AED214|Practicals in a Special Field II|0|3|1|212|
AED215|Project Management|3|0|3|212|
AED216|Methods & Materials|3|0|3|212|
AED217|Non-Instructional Solutions in Adult Education|2|3|2|212|
AED218|Philosophy of Adult Education II|3|0|3|212|
AED219|Human Relations I|3|0|3|212|
AED220|Human Relations II|3|0|3|212|
AED221|Information & Communication Technology (ICT) I|2|3|3|212|
AED222|Introduction to Research Methods in Adult Education|3|0|3|212|
AED223|Adult Education & National Development II|3|0|3|212|
AED224|Information & Communication Technology (ICT) II|2|3|3|212|
AED225|Design & Delivery Systems I|3|0|3|212|
AED226|Materials Development I|3|0|3|212|
AED301|Introduction to Guidance & Counselling|3|3|4|147|
AED302|Introduction to Data Analysis|3|3|4|148|
AED303|Methods and Skills I|3|3|4|147|
AED304|Methods and Skills II|3|0|3|148|
AED305|Programme Planning|3|3|4|147|
AED306|Gender Issues in Adult Education|3|0|3|148|
AED307|Introduction to Small-Scale Business Management|3|3|4|147|
AED308|Psychology of Adult Education II|3|0|3|212|
AED309|Report Writing|3|0|3|147|
AED310|Design and Delivery Systems II|3|0|3|455|
AED311|Psychology of Adult Education I|3|0|3|212|
AED312|Research Methods in Adult Education II|3|0|3|455|
AED313|Materials Development II|3|0|3|212|
AED314|Research Methods in Adult Ed. II|3|0|3|213|
AED315|Evaluation|3|0|3|212|
AED316|Design & Delivery Systems II|3|0|3|213|
AED317|Research Methods in Adult Education I|3|0|3|212|
AED318|Interpersonal Communication II|3|0|3|213|
AED320|Speech Communication II|3|0|3|213|
AED321|Interpersonal Communication I|3|0|3|212|
AED322|Counselling & Guidance in Adult Education I|3|0|3|213|
AED323|Speech Communication I|3|0|3|212|
AED324|Leadership in Organisations II|3|0|3|213|
AED326|Managing the Non-Profit Organisation II|3|0|3|213|
AED327|Leadership in Organisations I|3|0|3|212|
AED328|Human Resource Management II|3|0|3|213|
AED329|Managing the Non-profit Organisation I|3|0|3|212|
AED330|Community Development Theory II|3|0|3|213|
AED331|Human Resource Management I|3|0|3|212|
AED332|Literacy in Development II|3|0|3|213|
AED333|Community Development Theory I|3|0|3|212|
AED334|Environmental Education II|3|0|3|213|
AED335|Literacy in Development I|3|0|3|212|
AED337|Environmental Education I|3|0|3|212|
AED399|Research Project|0|3|2|147|
AED401|Communication for Development|3|2|3.7|213|
AED402|Application in Materials Development|0|3|1|213|
AED403|Practicals in a Special Field III|0|3|1|213|
AED404|Designing Open Learning Environments|3|0|3|213|
AED405|Qualitative Data Analysis & Reporting|3|3|4|213|
AED406|Quantitative Data Analysis & Reporting|3|3|4|213|
AED407|Mass Communication I|3|0|3|213|
AED409|Public Relations I|3|0|3|213|
AED410|Mass Communication II|3|0|3|213|
AED411|Counselling & Guidance in Adult education II|3|0|3|213|
AED412|Public Relations II|3|0|3|213|
AED413|Small-Scale Business Management I|3|0|3|213|
AED414|Small-Scale Business Management II|3|0|3|213|
AED415|Management of Public Enterprises|3|0|3|213|
AED416|Financial Management & Control in Organisations II|3|0|3|213|
AED417|Financial Management & Control in Organisations I|3|0|3|456|
AED418|Entrepreneurship Skills Development|3|0|3|213|
AED419|Policy Development for Life-long Learning (LLL)|3|0|3|213|
AED420|Community Development Strategies II|3|0|3|213|
AED421|Community Development Strategies I|3|0|3|213|
AED422|Women in Development II|3|0|3|213|
AED423|Comparative Studies in Literacy|3|0|3|213|
AED424|Participatory Methods in Community Development|3|0|3|213|
AED425|Women in Development (WID) I|3|0|3|213|
AED427|Adult Education, Peace & Human Rights|3|0|3|213|
AED499|Research Project|0|3|2|213|
AED601|Measurement and Evaluation|3|0|3|519|
AED602|Instructional Design and Technology|3|2|4.3|519|
AED603|Social Psychology of Adult Education|3|0|3|519|
AED612|Management of Resources|3|0|3|519|
AED613|Communication in Adult Education|3|0|3|519|
AED631|Counselling and Guidance in Adult Education|3|2|4.3|519|
AED632|Gender and Population in Adult Education|3|0|3|519|
AED633|Community Development and Literacy|3|0|3|519|
AED634|Management of Public Enterprises|3|0|3|519|
AED636|Small-Scale Business Management|3|0|3|519|
AED690|Seminar|0|2|1.3|519|
AEE101|Foundations of Agricultural Education|3|0|3|109|
AEE103|Introduction to Agricultural Extension|3|2|3.7|110|
AEE104|Information and Communication Technology in Extension|2|2|2.7|110|
AEE106|Social Psychology in Extension|2|0|2|110|
AEE108|Educational Psychology|2|0|2|109|
AEE110|Trends in Education|2|0|2|109|
AEE207|Adult Psychology|3|2|3.7|110|
AEE214|Instructional Communication|2|3|3|109|
AEE258|Curriculum Theory and Practice|3|0|3|109|
AEE301|Educational Research Methods|3|3|4|109|
AEE303|Methods of Teaching and Testing in Agriculture|2|3|3|109|
AEE311|Introduction to Rural Sociology|3|0|3|111|
AEE402|Seminar|0|2|0.7|110|
AEE403|Seminar in Agricultural Extension|0|3|1|111|
AEE404|Leadership and Management|3|0|3|110|
AEE408|Extension Education|2|0|2|107|
AEE411|Gender and Youth in Agriculture|2|2|2.7|111|
AEE412|Issues in Sustainable Development|3|0|3|111|
AEE413|Programme Planning and Development|2|2|2.7|111|
AEE414|Extension Leadership and Management|2|2|2.7|111|
AEE415|Introduction to Agro-industrial Extension|2|2|2.7|111|
AEE416|Monitoring and Evaluation in Extension|2|2|2.7|111|
AEE421|Applied Entrepreneurship|0|3|2|110|AEM309
AEE499|Research Project|0|3|2|110|AEE301
AEE603|Teaching: Theory and Practice Analysis|3|0|3|526|
AEE604|Leadership, Supervision, and Management|3|0|3|526|
AEE605|Advanced Educational Psychology|3|0|3|526|
AEE606|Environmental Education|3|0|3|526|
AEE607|Youth and Adult Life Long Learning|3|0|3|526|
AEE608|Values Education|3|0|3|526|
AEE609|Development Support Communication|3|0|3|526|
AEE610|Qualitative and Mixed Research Methods and Data Analysis|3|0|3|526|
AEE611|Quantitative Research Methods and Data Analysis|3|0|3|526|
AEE613|Agricultural Management and Supervision|3|0|3|526|
AEE624|Programme Planning, Monitoring and Evaluation|3|0|3|526|
AEE626|Social Theory, Social Change and Development|3|0|3|526|
AEE631|Curriculum Theory and Innovations|3|0|3|526|
AEE634|Theory and Practice of Counselling|2|2|3.3|526|
AEE635|Sustainable Development|3|0|3|526|
AEE637|Rural Development|3|0|3|526|
AEE638|Agricultural Knowledge Systems|3|0|3|526|
AEE639|Extension Systems and Methods|3|0|3|526|
AEE640|Rural Social Institutions and Organisations|3|0|3|526|
AEE641|Contemporary Issues in Education|3|0|3|526|
AEE644|Digital Learning|3|0|3|526|
AEE690|Seminar|0|3|2|526|
AEE701|Research Designs, Instruments, and Data Analysis|3|0|3|542|
AEE706|Special Topics|3|0|3|542|
AEE715|Scholarship, Communication, and Publication|3|0|3|542|
AEE716|Application of Multivariate Analysis in Agricultural Education|3|0|3|542|
AEE717|Proposal Writing for Agriculture Grantsmanship|3|0|3|542|
AEE719|Philosophical Foundations of Agricultural Education|3|0|3|542|
AEE731|Monitoring and Evaluation of Agricultural Projects|3|0|3|542|
AEE732|Information and Communication Technology in Agriculture|3|0|3|542|
AEE733|Perspectives in the Sociology of Education|3|0|3|542|
AEE734|Innovation and Technology Adoption|3|0|3|542|
AEE735|Philosophy, History, and Policies in Agricultural Extension|3|0|3|542|
AEE736|Teaching Agriculture in Higher Education|3|0|3|542|
AEE790|Seminar|0|3|2|542|
AEM101|Mathematics|3|2|3.7|106|
AEM102|Principles of Economics|3|0|3|107|
AEM103|Introduction to Agribusiness Accounting|2|2|2.7|108|
AEM104|Principles of Management|3|0|3|108|
AEM105|Introduction to Computers|3|2|3.7|106|
AEM107|Introduction to Agricultural Development|2|0|2|108|
AEM203|Mathematics for Economists|3|2|3.7|108|
AEM204|Intermediate Macroeconomics|3|0|3|108|
AEM205|Microfinance|3|2|3.7|108|
AEM206|Quantitative Methods for Agribusiness Decisions|3|2|3.7|108|
AEM207|Cooperative Management|3|0|3|108|
AEM208|Farm Management|3|0|3|107|
AEM212|Intermediate Microeconomics|3|0|3|108|
AEM214|Fundamentals of Statistics|2|2|2.7|107|
AEM301|Organization and Human Resource Management|2|0|2|107|
AEM303|Applied Agricultural Statistics|3|2|3.7|107|
AEM305|Research Methods|2|2|2.7|108|
AEM307|Introduction to Econometrics|3|2|3.7|108|
AEM309|Entrepreneurship|2|2|2.7|107|
AEM311|Seminar|0|2|0.7|108|
AEM401|Agricultural Marketing and Price Analysis|3|2|3.7|108|
AEM402|Agricultural Trade and Food Policy|3|2|3.7|109|
AEM403|Environmental and Natural Resources Economics|3|2|3.7|108|
AEM405|Project Planning and Management|3|2|3.7|108|
AEM406|Agribusiness Management|3|2|3.7|109|
AEM407|Production Economics|3|0|3|108|
AEM408|Agricultural and Rural Development|3|0|3|109|
AEM410|Agricultural and Development Finance|3|2|3.7|109|
AEM412|Computer Applications|0|3|1|110|
AEM421|Applied Entrepreneurship (Pre-req AEM309)|0|3|2|108|AEM309
AEM499|Research Project (Pre-req AEM305)|0|3|2|108|AEM305
AEM601|Micro-economics|3|0|3|524|
AEM602|Macroeconomics|3|0|3|525|
AEM603|Statistics for Economists|2|2|3.3|524|
AEM604|Research Methodology|3|0|3|525|
AEM605|Econometrics|2|2|3.3|524|
AEM606|Agricultural and Rural Development|3|0|3|525|
AEM607|Production Economics|2|0|2|524|
AEM608|Agribusiness Management|3|0|3|525|
AEM619|Mathematics for Economists|2|2|3.3|524|
AEM620|Agricultural Policy and Trade|3|0|3|525|
AEM621|Institutional and Behavioural Economics|2|0|2|524|
AEM632|Agribusiness Supply Chain Management|3|0|3|525|
AEM634|Agricultural Finance Management|3|0|3|525|
AEM636|Quantitative Analysis of Agricultural Policies|3|0|3|525|
AEM638|International Trade Policy|3|0|3|525|
AEM640|Farm Management and Production|2|2|3.3|525|
AEM642|Applied Economic Analysis|2|2|3.3|525|
AEM690|Seminar on Issues in Agricultural and Applied Economics|0|2|1.3|525|
AEM701|Econometric Methods|3|3|5|541|
AEM702|Advanced Research Methodology|3|0|3|541|
AEM703|Microeconomic Theory|3|0|3|541|
AEM704|Macroeconomic Theory|3|0|3|541|
AEM705|Contemporary Issues in Agricultural and Applied Economics|2|3|4|541|
AEM706|Operations Research in Agribusiness Management|2|3|4|541|
AEM707|Agribusiness Management|3|0|3|541|
AEM709|Agricultural Policy Analysis|3|0|3|541|
AEM711|Agricultural and Rural Development|3|0|3|541|
AEM713|Environmental and Natural Resource Management|3|0|3|541|
AEM732|Agricultural Finance and Risk Management|3|0|3|541|
AEM733|Project Planning and Management|3|0|3|541|
AEM734|Agricultural Marketing and Price Analysis|3|0|3|541|
AEM735|Farming Systems and Sustainable Livelihood|3|0|3|541|
AEM737|International Trade and Policy|3|0|3|541|
AEM739|Agribusiness Supply Chain Management|3|0|3|542|
AEM741|Natural Resource Economics and Management|2|3|4|542|
AEM743|Environmental Valuation and Applications|3|0|3|542|
AEM745|Farm Management and Production|3|0|3|542|
AEM747|Environmental Economics and Policy|3|0|3|542|
AEM749|Quantitative Agricultural Policy Analysis|3|0|3|542|
AEM790|Seminar|0|3|2|541|
ALL101|Introduction to Modern African Literature|3|0|3|163|
ALL102|Introduction to Oral Literature/Orature|3|0|3|165|
ALL103|Introduction to Phonetics and Phonology|3|0|3|150|
ALL104|Morphology and Syntax|3|0|3|163|
ALL201|Post-colonial African Fiction & Non Fiction|3|0|3|163|
ALL202|Post-colonial African Poetry and Drama|3|0|3|163|
ALL203|Studies in Oral Poetic and Traditional Dramatic Forms|3|0|3|163|
ALL204|Advanced Syntax|3|0|3|163|
ALL206|The Noun Phrase in siSwati|3|0|3|150|
ALL207|Advanced Phonology|3|0|3|163|
ALL300|Creative Writing: Theory and Practice|3|0|3|272|
ALL301|A Thematic & Historical Survey of SiSwati Literature|3|0|3|163|
ALL302|Modern African Drama and Theatre|3|1|3.3|272|
ALL303|Historical and Comparative Indo-European Linguistics|3|0|3|272|
ALL304|Theatre in Education|3|1|3.3|272|
ALL305|Introduction to Translation: Theory and Practice|3|0|3|163|
ALL306|Studies in Oral Narratives and Fixed Forms|3|0|3|163|
ALL307|The Verb Phrase in SiSwati|3|0|3|163|
ALL308|Theories and Research in Oral Literature|3|0|3|272|
ALL310|Study of Poetry: Practical Analysis|3|0|3|272|
ALL311|Introduction to Grammar of a Second Language I|3|0|3|272|
ALL312|Introduction to Grammar of a Second Language II|3|0|3|272|
ALL314|Research Methodology in African Languages and Literature|3|0|3|272|
ALL320|Sign Language|3|0|3|272|
ALL330|Ethnography of Speaking|3|0|3|272|
ALL340|Advanced Studies in Translation and Interpretation|3|0|3|272|
ALL401|New Literatures in English (Commonwealth Literatures)|3|0|3|164|
ALL402|African Women Writers|3|0|3|272|
ALL403|Literature of the African Diaspora|3|0|3|164|
ALL404|Advanced Studies in Oral Literature/Orature|3|0|3|272|
ALL405|The Adverb, Ideophone, Conjunctive and Interjective in SiSwati|3|0|3|150|
ALL406|Women and Oral Literature|3|0|3|272|
ALL407|Historical and Comparative Bantu Linguistics|3|0|3|164|
ALL408|Topics in Applied Linguistics|3|0|3|272|
ALL409|Introduction to Lexicography|3|0|3|164|
ALL499|Research Project|0|3|2|272|
ALL601|Advanced Topics in Phonology and Morphology|3|0|3|514|
ALL602|Advanced Lexicography|3|0|3|514|
ALL603|Theoretical issues in Generative Syntax And Semantics|3|0|3|514|
ALL604|Studies in Interpreting|2|2|3.3|514|
ALL605|Theoretical issues in Translation Studies|3|0|3|514|
ALL606|Theoretical Issues in Language Acquisition|3|0|3|514|
ALL607|Advanced Research Methods in Language/Linguistics|3|0|3|514|
ALL608|Contemporary Issues in Historical Linguistics|3|0|3|514|
ALL609|Language Planning and Policy|3|0|3|514|
ALL610|Sign Language Linguistics|3|0|3|514|
ALL611|Corpus Linguistics|3|0|3|514|
ALL612|Onomastics|3|0|3|514|
ALL614|Experimental Phonetics|2|3|4|514|
ALL621|Nguni Literatures|3|0|3|513|
ALL622|Thematic Concerns in the African Novel|3|0|3|513|
ALL623|Comparative Study of African Orature|3|0|3|513|
ALL624|Developments of African Theatre and Drama|2|2|3.3|513|
ALL626|African Poetry and the Contemporary Experience|3|0|3|513|
ALL627|Advanced Research Methods in Literature|3|0|3|513|
ALL628|Gender and African Literature|3|0|3|513|
ALL629|Literature of the Black Diaspora|3|0|3|513|
ALL630|The African Biography and Autobiography|3|0|3|513|
ALL631|Special Author|3|0|3|513|
ALL632|Advanced Creative Writing|2|2|3.3|513|
ALL633|Children’s Literature|3|0|3|513|
ALL634|African Film Studies|2|2|3.3|513|
ALL635|Contemporary Trends in African Literature|3|0|3|513|
ALL690|Seminar|0|2|1.3|513|
ASC102|Introduction to Animal Science|2|2|2.7|113|
ASC103|Introduction to Ecology|2|2|2.7|112|
ASC104|Zoology|3|2|3.7|107|
ASC105|Principles of Animal Behaviour and Welfare|2|0|2.7|113|
ASC106|Principles of Aquaculture|2|2|2.7|107|
ASC201|Pig and Rabbit Production|2|2|2.7|109|
ASC202|Poultry Production|2|2|2.7|109|
ASC203|Biochemistry|3|3|4|109|CPR103
ASC204|Range Management|2|3|3|113|ASC101
ASC205|Principles of Genetics|2|2|2.7|109|
ASC206|Pasture and Fodder Management|2|3|3|113|
ASC207|Anatomy and Physiology of Farm Animals|2|2|2.7|109|
ASC208|Introduction to Wildlife Management|2|2|2.7|113|
ASC209|Ruminant Animal Production|2|3|3|108|
ASC211|Non-Ruminant Animal Production|2|2|2.7|108|
ASC213|Livestock and the Environment|2|2|2.7|114|
ASC303|Nutrition, Feeds and Feeding|3|3|4|109|ASC203
ASC305|Research Methods|2|2|2.7|113|
ASC307|Reproductive Physiology|2|2|2.7|113|
ASC401|Beef Production|2|2|2.7|113|
ASC404|Goat and Sheep Production|2|2|2.7|113|
ASC405|Animal Breeding|2|2|2.7|113|
ASC406|Animal Health|2|2|2.7|111|
ASC407|Seminar|0|2|0.7|113|
ASC408|Apiculture|3|2|3.7|113|
ASC409|Aquaculture Production|3|3|4|107|
ASC410|Meat Science|2|2|2.7|113|
ASC421|Applied Entrepreneurship|0|3|2|113|AEM309
ASC499|Research Project|0|3|2|113|
ASC601|Research & Statistical Methods|2|2|3.3|527|
ASC602|Animal Breeding & Genetics|2|2|3.3|527|
ASC603|Dairy Lactation & Biochemistry|2|2|3.3|527|
ASC604|Animal Biotechnology|2|2|3.3|527|
ASC606|Dairy Processing & Quality Control|2|2|3.3|527|
ASC607|Ruminant Nutrition|2|2|3.3|527|
ASC608|Non-Ruminant Nutrition|2|2|3.3|527|
ASC609|Population Genetics|2|2|3.3|527|
ASC610|Animal Feed Resources & Processing|2|2|3.3|527|
ASC611|Molecular Genetics|2|2|3.3|527|
ASC612|Animal Production Systems|3|0|3|536|
ASC613|Animal Behaviour & Welfare|2|2|3.3|527|
ASC614|Animal Welfare and Legislation|3|0|3|536|
ASC615|Dairy Animal Nutrition|2|2|3.3|527|
ASC616|Rangeland Management|3|0|3|536|
ASC622|Food Biotechnology|2|2|3.3|537|
ASC631|Animal Physiology & Endocrinology|2|2|3.3|527|
ASC632|Applied Animal Herd Health Management|2|2|3.3|527|
ASC633|Wildlife Management and Conservation|2|2|3.3|527|
ASC634|Animal Conservation Genetics|2|2|3.3|528|
ASC635|Environmental Impact of Animal Production|2|2|3.3|527|
ASC636|Dairy Production & Management Systems|2|2|3.3|528|
ASC637|Dairy Fermentation|2|2|3.3|527|
ASC638|Environmental Impact of Livestock Production|3|0|3|537|
ASC690|Seminar|0|3|2|527|
ASD102|Introduction to Dairy Science|2|2|2.7|114|
ASD204|Milking and Milking Hygiene|2|2|2.7|114|
ASD301|Food and Dairy Microbiology|2|2|2.7|113|
ASD401|Dairy Biotechnology and Biosafety|3|3|4|114|
ASD402|Dairy Technology|3|3|4|110|ASC203
ASD403|Dairy Production|3|3|4|113|
ASD404|Dairy Animal Feeding|2|3|3|115|ASC303
ASD407|Seminar|0|2|0.7|114|
ASD421|Applied Entrepreneurship|0|3|2|114|AEM309
ASD499|Research Project|0|3|2|114|
BIO101|Introductory Botany|3|3|4|151|
BIO102|Introductory Zoology|3|3|4|191|
BIO202|Introductory Molecular Biology|2|0|2|191|
BIO211|Genetics|2|0|2|191|
BIO212|Practicals in Biology II|0|3|1|333|
BIO241|Cryptogamic Botany|3|1.5|3.5|191|
BIO242|Vertebrate Zoology|3|1.5|3.5|191|
BIO251|Invertebrate Zoology|3|1.5|3.5|191|
BIO252|Spermatophyta|3|1.5|3.5|191|
BIO261|Plant Morphology|3|0|3|191|
BIO262|Introductory Animal Physiology|3|0|3|191|
BIO271|Introductory Animal Physiology|2|0|2|191|
BIO301|Biostatistics|3|0|3|191|
BIO311|Ecology|3|0|3|191|
BIO312|Evolution|3|0|3|191|BIO202
BIO321|Practicals in Biology III|0|3|1|191|
BIO322|Practicals in Biology IV|0|3|1|191|
BIO332|Population Ecology|3|0|3|326|
BIO341|Advanced Molecular Biology|3|0|3|191|BIO202
BIO342|Genomics|2|0|2|326|
BIO352|Biochemistry & Cell Biology|3|0|3|326|BIO202
BIO362|Aquatic Ecology|2|0|2|326|
BIO372|Entomology|3|0|3|326|
BIO401|Practicals in Biology V|0|3|1/2|335|
BIO402|Systematics|3|0|3|326|
BIO411|Modern Trends in Biology I|3|0|3|192|
BIO412|Practicals in Biology VI|0|3|1|326|
BIO422|Modern Trends in Biology II|3|0|3|326|
BIO431|Animal Physiology|3|0|3|192|
BIO432|Microbiology & Immunology|3|0|3|326|
BIO434|Integrated Pest Management|2|0|2|326|
BIO442|Plant Physiology|3|0|3|192|
BIO443|Conservation Biology|2|0|2|326|
BIO446|Parasitology|3|0|3|191|
BIO451|Bioinformatics|2|0|2|326|
BIO452|Plant Pathology|3|0|3|326|
BIO454|Mammalogy|3|0|3|326|
BIO461|Biotechnology|3|0|3|326|BIO341
BIO462|Virology|2|0|2|326|
BIO471|Histology|2|0|2|326|
BIO472|Entomology|3|0|3|326|
BIO481|Plant Morphology|3|0|3|326|
BIO484|Drug Metabolism & Toxicology|3|0|3|326|
BIO486|Human Anatomy|2|0|2|326|
BIO491|Restoration Ecology|2|0|2|326|
BIO492|Medical Microbiology|2|0|2|326|
BIO499|Research Project|0|5|2|326|
BIO601|Environmental Law|3|0|3|535|
BIO602|Biological Research Techniques|3|0|3|535|
BIO603|Ecological Techniques I|3|3|5|532|
BIO604|Biological Resources Management|3|0|3|535|
BIO605|Applied Ecology|3|0|3|532|
BIO606|African Ecology and Conservation|3|0|3|535|
BIO607|Research Methods|2|2|3.3|532|
BIO608|Microbes as a Resource|3|0|3|535|
BIO609|Biodiversity Conservation|3|0|3|532|
BIO610|Landscape Ecology|3|0|3|532|
BIO618|Aquatic Conservation|3|0|3|532|
BIO620|Population Dynamics|3|0|3|532|
BIO622|Ecological Techniques II|0|3|2|532|
BIO631|Systematics and Phylogeography|3|0|3|532|
BIO632|Predictive Niche Modelling|3|0|3|532|
BIO633|Mammalian Conservation|3|0|3|532|
BIO634|Integrated Pest Management|3|0|3|532|
BIO636|Invertebrate Ecology|3|0|3|532|
BIO638|Bio Control and Ecosystems|3|0|3|537|
BIO690|Seminar|0|2|1.3|532|
BUS002|Foundations of Entrepreneurship and Small Business Management|3|0|3|124|
BUS111|Introduction to Business Computing|3|3|4|121|
BUS122|Principles of Marketing|3|0|3|121|
BUS134|Principles of Management|3|0|3|121|
BUS202|Business Communications|3|0|3|122|
BUS211|Management Information Systems I|3|0|3|121|
BUS212|Management Information Systems II|3|0|3|122|
BUS221|Marketing Management|3|0|3|121|
BUS231|Organisational Theory and Behaviour I|3|0|3|155|
BUS232|Organizational Theory and Behaviour II|3|0|3|122|
BUS301|Research Methodology|3|0|3|122|
BUS303|Entrepreneurship and Small Business Management|3|0|3|122|
BUS304|Applied Entrepreneurship|1|3|2|122|
BUS305|Business Environment|3|0|3|122|
BUS310|Project Management|3|0|3|123|
BUS312|Leadership in Organisations|3|0|3|124|
BUS320|Marketing Research|3|0|3|123|
BUS321|Foundations of Marketing Communications|3|0|3|123|
BUS322|Marketing Communications|3|0|3|123|
BUS323|Global Marketing Environment|3|0|3|123|
BUS324|Global Marketing Management|3|0|3|123|
BUS325|Services Marketing I|3|0|3|123|
BUS326|Services Marketing II|3|0|3|123|
BUS327|Advertising|3|0|3|123|
BUS328|Introduction to Tourism Marketing|3|0|3|123|
BUS332|International Business|3|0|3|123|
BUS333|Human Resources Management I|3|0|3|122|
BUS334|Human Resources Management II|3|0|3|123|
BUS335|Industrial Relations System|3|0|3|122|
BUS336|Industrial Relations Practice & Institutions|3|0|3|123|
BUS339|The Tourism and Hotel Industry|3|0|3|124|
BUS401|Strategic Management I|3|0|3|122|
BUS402|Strategic Management II|3|0|3|122|
BUS405|Purchasing and Supply Chain Management|3|0|3|157|
BUS412|Strategic Information Systems|3|0|3|122|
BUS421|Public Relations|3|0|3|123|
BUS422|Consumer Behaviour|3|0|3|123|
BUS423|Tourism Marketing|3|0|3|123|
BUS424|Applied Marketing|1|3|2/3|123|
BUS425|Strategic Marketing Management|3|0|3|123|
BUS426|E-Commerce|3|0|3|123|
BUS427|Sales Management|3|0|3|123|
BUS428|Marketing Logistics|3|0|3|123|
BUS431|Operations Management I|3|0|3|123|
BUS432|Operations Management II|3|0|3|123|
BUS433|Human Resource Development|3|0|3|123|
BUS434|Change Management|3|0|3|123|
BUS435|Purchasing and Supply Chain Management|3|0|3|123|
BUS440|Environmental Issues in Business|3|0|3|124|
BUS441|Web Design|2|3|3|124|
BUS451|Internship Training|0|6|2|123|
BUS499|Research Project|0|6|2|123|
BUS602|Human Resource Management|2|0|2|515|
BUS603|Organisational Behaviour|2|0|2|515|
BUS604|Marketing Management|2|0|2|515|
BUS606|Business Ethics|2|0|2|515|
BUS611|Business Quantitative Analysis|2|0|2|516|
BUS612|Business Qualitative Analysis|2|0|2|515|
BUS613|Business Research Methodology|2|0|2|515|
BUS615|Management Information Systems|2|0|2|515|
BUS617|Advanced Operations Management|2|0|2|517|
BUS619|Strategic Management|2|0|2|515|
BUS631|Change Management|2|0|2|515|
BUS632|Small Business Management and Entrepreneurship|2|0|2|515|
BUS633|Sports Management & Leadership|2|0|2|518|
BUS634|E-Commerce and Internet Marketing|2|0|2|515|
BUS635|Negotiation and Dispute Resolution|2|0|2|518|
BUS640|Marketing and Consumer Research|2|0|2|515|
BUS641|Consumer Behaviour|2|0|2|516|
BUS643|Advertising, and Intergreted Brand Promotion|2|0|2|516|
BUS644|Retailing and Marketing Channels|2|0|2|516|
BUS645|Sales Management|2|0|2|516|
BUS646|Digital and Relationship Marketing|2|0|2|516|
BUS648|Innovation and New Product Development|2|0|2|516|
BUS651|Project Management|2|0|2|517|
BUS652|Total Quality Management and Performance Measurements|2|0|2|518|
BUS653|Purchasing and Supply Chain Management|2|0|2|517|
BUS654|Business Logistics Management|2|0|2|518|
BUS655|Adv. Operations Management & Business Simulation Modelling|2|0|2|515|
BUS656|Demand Forecasting Management|2|0|2|518|
BUS660|Sports Marketing and Event Management|2|0|2|518|
BUS662|Sports Sponsorships and Marketing Communications|2|0|2|518|
BUS664|Advanced Sports Marketing and Social Media|2|0|2|518|
BUS690|Seminar in Business|0|3|2|515|
CAE117|Professional English I|3|0|3|405|
CAE118|Professional English II|3|0|3|405|
CED101|Consumer Education|3|0|3|131|
CED102|Educational and Developmental Psychology|3|0|3|133|
CED104|Introduction to Extension and Community Development|1|2|1.7|131|
CED202|Child Care & Development|3|2|3.7|132|
CED203|Teaching Clothing and Textiles I|2|3|3|133|
CED204|Micro-Peer Teaching|0|3|1|133|
CED205|Gender and Development|2|0|2|132|
CED206|Teaching Clothing and Textiles II|2|3|3|133|
CED207|Foundations of Vocational and Technical Education in Consumer Science|3|0|3|133|
CED208|Community Development|3|0|3|132|
CED209|Curriculum Theory and Planning|3|0|3|133|
CED210|Community Service|1|3|2|133|
CED212|Food Preparation|2|3|3|133|
CED301|Research Methods|2|2|2.7|132|
CED303|Teaching and Learning|2|3|3|133|
CED305|Food Security|2|0|2|132|
CED309|Household Technology & Management|2|3|3|132|
CED311|Curriculum Studies in Vocational and Technical Consumer Sciences|3|0|3|133|
CED315|Educational Research Methods|2|2|2.7|133|
CED401|Seminar in Consumer Science|0|2|0.7|132|
CED402|Family Finance Management|3|0|3|132|
CED403|Contemporary Issues in the Family|2|0|2|132|
CED405|Population Studies and Health|3|0|3|132|
CED406|Interior Designing|2|3|3|132|
CED407|Instructional Materials and Educational Technology|3|0|3|133|
CED408|School Admin and Finance Management|3|0|3|133|
CED409|Guidance and Counselling|3|0|3|132|
CED410|Measurement and Evaluations in Education|3|0|3|133|
CED411|Business Innovation and Entrepreneurship|0|3|2|133|
CED414|Experimental Vocational and Technical Ed|0|3|2|133|
CED421|Applied Entrepreneurship|0|3|2|132|AEM309
CED499|Research Project|0|3|2|132|CED301
CED602|Curriculum Theory & Innovations in Consumer Science|3|0|3|532|
CED603|Administration and Resource Management for Educational Leaders|3|0|3|532|
CED604|Measurement and Testing in Consumer Science|3|0|3|532|
CED605|Education for Sustainable Development|3|0|3|532|
CED606|Vocational Education in Consumer Science|3|0|3|532|
CED607|Quantitative Research Methods in Education|2|2|3.3|532|
CED608|Qualitative Research Methods in Education|2|2|3.3|532|
CED609|Counselling and Student Welfare|3|0|3|532|
CED633|Special Needs Education|3|0|3|532|
CED634|Advanced Teaching Methods|3|0|3|533|
CED636|Educational Policy Studies|3|0|3|533|
CED690|Seminar in Consumer Science Education|0|2|1.3|532|
CED699|Master’s Thesis|6|0|6|533|
CHE109|Introductory Chemistry I|3|3|4|358|
CHE151|Introductory Chemistry I|3|3|4|151|
CHE152|Introductory Chemistry II|3|3|4|191|
CHE201|Chemistry Practicals I|0|3|1|191|
CHE202|Chemistry Practicals II|0|3|1|191|
CHE211|Good Laboratory Practices and Management|1|0|1|192|
CHE212|Introduction to Analytical Chemistry|3|0|3|191|
CHE221|Atomic Structure, Bonding and Main Group Chemistry|3|0|3|191|
CHE232|Functional Group Chemistry & Stereochemistry|3|0|3|191|
CHE241|Introduction to Thermodynamics|3|0|3|191|
CHE242|Applied Thermodynamics|3|0|3|327|
CHE301|Chemistry Practicals III|0|3|1|192|
CHE302|Chemistry Practicals IV|0|3|1|193|
CHE303|Research Methods|2|0|2|327|
CHE312|Spectro-analytical and Separation Methods|3|0|3|193|
CHE321|Chemical Applications of Group Theory|2|0|2|192|
CHE322|Coordination and Transition Metal Chemistry|3|0|3|193|CHE221
CHE331|Organic Spectroscopy & Structure Elucidation|2|0|2|192|
CHE332|Organic Reactions and Synthesis|2|0|2|327|CHE232
CHE341|Transport and Kinetics|2|0|2|192|
CHE342|Theory of Spectroscopy|2|0|2|327|
CHE343|Introduction to Quantum Mechanics|2|0|2|192|
CHE401|Chemistry Practicals V|0|6|2|327|
CHE402|Chemistry Practicals VI|0|6|2|327|
CHE411|Electroanalytical Methods|3|0|3/4|327|
CHE421|Physical Methods of Inorganic Chemistry|2|0|2|327|
CHE422|Organometallic Chemistry|2|0|2|327|
CHE431|Heterocyclic Chemistry|2|0|2|193|
CHE432|Natural Products and Medicinal Chemistry|2|0|2|327|
CHE434|Synthetic Polymers|2|0|2|327|
CHE442|Applied Physical Chemistry|3|0|3|327|
CHE452|Environmental Chemistry|2|0|2|327|
CHE454|Industrial Chemistry|2|0|2|327|
CHE499|Research Project|0|5|2|327|
CHE601|Chemotherapy|3|0|3|528|
CHE602|Applied Spectroscopy|3|0|3|528|
CHE603|Methods of Organic Synthesis|3|0|3|528|
CHE604|Research Methods in Chemistry|3|0|3|528|
CHE605|Natural Products I|3|0|3|528|
CHE606|Separation Methods|3|0|3|528|
CHE607|Spectro-analytical Chemistry|3|0|3|528|
CHE608|Instrumental Techniques in Chemistry|0|6|4|528|
CHE609|Thermal and Electro-analytical Methods|3|0|3|528|
CHE610|Chemical Pollution Studies|3|0|3|528|
CHE611|Special Analytical Techniques|3|0|3|528|
CHE612|Environmental Chemistry|3|0|3|536|
CHE613|Environmental Pollution|3|0|3|535|
CHE614|Electro-analytical Methods|3|0|3|540|
CHE616|Dyeing and Dyestuff Chemistry|3|2|4.3|540|
CHE618|Applied Polymer Chemistry|3|0|3|540|
CHE631|Special Topics in Natural Products and Medicinal Chemistry|3|0|3|528|
CHE632|Natural Products II|3|0|3|528|
CHE633|Bio-Inorganic Chemistry|3|0|3|528|
CHE634|Traditional Medicine|3|0|3|528|
CHE635|Analytical Chemistry I|2|3|4|541|
CHE636|Special Topics in Environmental/Analytical Chemistry|3|0|3|528|
CHE637|Biochemistry|3|2|4.3|541|
CHE638|Analytical Chemistry II|2|3|4|541|
CHE690|Seminar|0|3|1.3/2|528|
CHN101|Introduction to Community Health Nursing|3|0|3|235|
CHN102|Family as a Unit of Care|2|0|2|222|
CHN103|Foundations of Community Health Nursing|2|0|2|222|
CHN104|The family as a unit of care Practicum|0|7|2.1|224|
CHN105|Primary Health Care|1|0|1|222|
CHN106|Sociology for Community Health Nursing Practice|2|0|2|222|
CHN107|Foundations and Principles of Health Promotion|2|0|2|222|
CHN109|Theories for Community Health Nursing Practice|2|0|2|225|
CHN121|Introduction to Community Health Nursing Clinical Practicum|0|8|2.7|235|
CHN200|Sexual and Reproductive Health and Rights|2|0|2|223|
CHN202|Health Status Appraisal II|2|1|2.3|223|
CHN203|Health Status Appraisal I|2|1|2.3|223|
CHN204|Health Deviations and Nursing Management II|2|0|2|223|
CHN205|Maternal Health|2|0|2|223|
CHN206|Health Deviations and Nursing Management II Practicum|0|7|2.1|223|
CHN207|Integrated Management of Childhood Illnesses|2|0|2|223|
CHN208|Pharmacology for Nurses|2|0|2|223|
CHN209|Maternal and Child Health Practicum|0|7|2.1|223|
CHN210|Prevention, Control and Management of Non-communicable Diseases|2|0|2|223|
CHN211|Introduction to Epidemiology|2|0|2|223|
CHN212|Prevention, Control and Management of Non-communicable Diseases Practicum|0|7|2.1|223|
CHN213|Community Health Nursing Ethics, Professional Practice and the Law|2|0|2|223|
CHN214|Epidemiology and Communicable Diseases|3|0|3|235|
CHN215|Health Deviations and Nursing Management I|2|0|2|223|
CHN217|Health Deviations and Nursing Management I Practicum|0|7|2.1|223|
CHN219|Introduction to Social Psychology|2|0|2|223|
CHN220|Community Health Nursing|2|0|2|235|
CHN222|Community Health Nursing Clinical Practicum|0|5|1.7|235|
CHN300|Proposal Development|0|3|1/2|224|
CHN301|Research Methods I|2|0|2|223|
CHN302|Community Nutrition|2|0|2|224|
CHN303|Theories for Community Health Nursing Practice|2|0|2|224|
CHN304|Community Health Nursing Leadership and Management|2|0|2|224|
CHN306|Community Health Nursing Leadership and Management Practicum|0|7|2.1|224|
CHN307|Introduction to Community Mental Health Nursing and Counselling|2|0|2/3|223|
CHN308|School Health Nursing|2|0|2/2.4|224|
CHN309|Introduction to Community Mental Health Nursing and Counselling Practicum|0|7|2.1|223|
CHN310|School Health Nursing Practicum|0|7|2/2.1/2.3|224|
CHN311|Introduction to Health Statistics|2|0|2|223|
CHN313|Health Deviations and Nursing Management III|2|0|2|223|
CHN314|Palliative care|2|0|2/3|224|
CHN315|Health Deviations and Nursing Management III Practicum|0|7|2.1|223|
CHN317|Prevention, Control and Management of Selected Communicable Diseases|2|0|2|223|
CHN319|Prevention, Control and Management of Selected Communicable Diseases Practicum|0|7|2.1|223|
CHN321|Introduction to Mental Health /Psychiatric Nursing Clinical Practicum|0|5|1.7|235|
CHN322|Community Mental Health Nursing II|3|0|3|240|
CHN323|Introduction to Midwifery|2|0|2/3|223|
CHN324|Community Mental Health Nursing IV|3|0|3|240|
CHN327|Ethos and Professional Practice in Mental Health Nursing|3|0|3|239|
CHN328|Health Assessment, Diagnosis and Treatment II|3|1|3.3|240|
CHN329|Health Assessment, Diagnosis and Treatment I|3|1|3.3|239|
CHN331|Leadership in Health Services|2|0|2|239|
CHN333|Community Mental Health Nursing I|3|0|3|239|
CHN350|A Conceptual Framework for Mental HealthNursing|2|0|2|240|
CHN400|Drug and Alcohol Abuse Counselling|3|1|3.3|226|
CHN401|Theoretical Development of Mental Health Nursing|2|0|2|226|
CHN402|Introduction to Psychotherapy|3|2|2/3.7|226|
CHN403|Primary Mental Health Nursing|2|0|2|226|
CHN404|Psychopharmacology|3|0|3|226|
CHN405|The DSM Diagnostic Criteria|2|0|2|226|
CHN406|Nursing Management of Adult Mental Disorders|3|1|3.3|226|
CHN407|Nursing Management of Childhood Mental Disorders|3|1|3.3|226|
CHN408|Mental Health Nursing Clinical Practicum II|0|16|4.8/5.3|226|
CHN409|Mental Health Nursing Clinical Practicum I|0|16|4.8/5.3|226|
CHN411|Ethical and Legal Aspects of Mental Health Nursing|3|0|3|226|
CHN412|Counselling for Drug and Alcohol Abuse|3|1|3.3|237|
CHN414|Social Determinants of Health|1|0|1|224|
CHN415|Community Health Nursing I|3|4|4.3|502|
CHN416|Health Informatics|2|1|2.3|224|
CHN417|Community Development|3|0|3|224|
CHN418|Quality Improvement in Community Health Nursing|2|0|2|224|
CHN419|Occupational Health Nursing|2|0|2|224|
CHN420|Geriatric Nursing|2|0|2|224|
CHN421|Domiciliary Nursing|2|0|2|224|
CHN422|Maternal and Child Nutrition|2|0|2|229|
CHN423|Community Health Nursing practicum II|0|7|2.1|224|
CHN425|Community Health Nursing II|3|4|4.3|502|
CHN451|Ethical Issues, Dilemmas and Professional Practice in Community Mental Health Nursing|3|0|3|501|
CHN455|Normal Psychological Developments I|3|4|4.3|501|
CHN456|Normal Psychological Developments II|3|4|4.3|501|
CHN499|Research Project|0|3|1/2|224|
CHN520|Community Health Nursing III|3|6|4.3/5|502|
CHN521|Community Health Nursing IV|3|6|4.3/5|502|
CHN551|Mental Health Problems and Society I|3|4|4.3|501|
CHN553|Mental Health Problems & Society II|3|3|4|502|
CHN554|Treatment and Management Modalities for Mental Health Problems I|3|6|5|501|
CHN555|Treatment and Management Modalities for Mental Health Problems II|3|3|4/5|502|
CHS101|Computing for Health Science|1|2|1.7|235|
CMH323|, CMH329 and|0|16|5.3|239|
CMH324|, CMH328 and|0|16|5.3|240|
CPR101|Introductory Agricultural Entomology|3|2|3.7|109|
CPR102|Introduction to Agronomy|3|2|3.7|111|
CPR103|Chemistry|3|3|4|106|
CPR104|Botany|3|2|3.7|107|
CPR105|Agrometeorology|2|0|2.7|111|
CPR201|Crop Pest and Management|3|2|3.7|110|CPR101
CPR204|Pedology|2|2|2.7|112|
CPR205|Introductory Soil Science|2|2|2.7|107|
CPR206|Plant Pathology and Crop Disease Management|2|2|2.7|109|
CPR207|Microbiology|2|3|2.7/3|112|
CPR208|Sugarcane Production|2|2|2.7|112|
CPR213|Cereal and Pulse Crop Production|2|2|2.7|112|
CPR214|Fibre, Stimulants and Tuber Crop Production|2|2|2.7|112|
CPR215|Plant Physiology|2|2|2.7|109|
CPR217|Crop Husbandry|2|2|2.7|107|
CPR218|Arable Crops|2|2|2.7|107|
CPR301|Crop Nutrition|3|2|3.7|112|
CPR307|Research Methods and Experimentation|3|2|3.7|112|
CPR402|Soil Management|3|2|3.7|112|
CPR403|Crop Breeding|3|2|3.7|112|
CPR405|Seminar|0|2|0.7|112|
CPR406|Sustainable Cropping Systems|3|2|3.7|112|
CPR409|Crop Protection Techniques|2|2|2.7|112|
CPR411|Mushroom Production|0|3|2|112|
CPR413|Weed Management|2|2|2.7|112|
CPR421|Applied Entrepreneurship|0|3|2|112|AEM309
CPR499|Research Project|0|3|2|112|CPR303
CPR601|Crop Physiology in Relation to Agricultural Productivity|3|0|3|534|
CPR602|Cropping Systems in Semi-Arid Tropics|2|3|4/4.3|534|
CPR603|Crop Genetics and Breeding|3|2|4.3|534|
CPR604|Soil Chemistry and Fertility|3|2|4.3|534|
CPR605|Biotechnology and Molecular Techniques|2|2|3.3|533|
CPR606|Field Research Methods & Biometry|3|0|3/4.3|533|
CPR608|Agricultural and Forest Entomology|2|2|3.3|533|
CPR609|Pesticide Chemistry, Toxicology and Applications|2|2|3.3|533|
CPR610|Insect Physiology and Ecology|2|2|3.3|533|
CPR611|Phytosanitary Legislation, Regulations and Standards|2|0|2|533|
CPR614|Postharvest Pest Management|3|0|3|533|
CPR616|Agricultural Mycology|2|2|3.3|533|
CPR618|Plant Bacteriology|2|2|3.3|533|
CPR620|Plant Virology|2|2|3.3|533|
CPR622|Herbicide Physiology and Technology|2|2|3.3|534|
CPR624|Weed Ecology and Management|3|2|4.3|534|
CPR631|Stress Physiology|3|2|4.3|534|
CPR632|Weed Science|3|2|4.3|534|
CPR633|Post-harvest Crop Protection|3|2|4.3|534|
CPR634|Sustainable Crop Production|3|2|4.3|534|
CPR635|Seed Science|3|2|4.3|534|
CPR636|Agricultural Entomology|3|2|4.3|534|
CPR637|Integrated Pest Management|2|2|3.3|533|
CPR638|Phytopathology|3|2|4.3|534|
CPR639|Agricultural Nematology|2|2|3.3|533|
CPR640|Host-Plant Resistance|3|0|3|533|
CPR642|Pest and Disease Epidemiology|2|2|3.3|533|
CPR690|Seminar|0|2|1.3|533|
CPS101|Introduction to Psychology|3|0|3|405|
CPS102|Self-management and Development|3|0|3|405|
CPS104|Human Rights and Child Protection|3|0|3|405|
CPS201|Child &Youth Development|3|0|3|405|
CPS202|Care and Support of Children at Risk|3|0|3|405|
CPS203|Integrated Development in Communities|3|0|3|405|
CPS204|Capstone: Service Learning Placement|0|6|2|405|
CPS205|Introduction to Counselling|3|0|3|405|
CSC101|Computer Skills Foundation|1|1|1.3|145|
CSC104|Computer Applications|3|2|3.7|361|
CSC111|Introduction to Computer Science|3|3|4|204|
CSC112|Computer Programming I|3|3|4|204|
CSC113|Introduction to Information Technology|3|0|3|361|
CSC121|Communication Fundamentals|3|2|3.7|361|
CSC201|Introduction to Logic|3|2|3.7/4|208|
CSC203|Discrete Mathematics|3|2|3.7|361|
CSC205|Probability and Statistics|3|2|3.7|362|
CSC211|Theory of Computation|3|3|4|328|
CSC213|Computer Programming II|3|3|4|205|CSC112
CSC222|Computer Architecture & Organization I|3|2|3.7|205|
CSC242|Object Oriented Programming|3|3|4|328|
CSC251|Human computer interaction|3|2|3.7|361|
CSC262|IT Law and Ethics|3|0|3/3.7|361|
CSC272|Database Design I|3|2|3.7|205|
CSC300|Mini Project|0|6|2|371|
CSC302|IT Research Methods|3|2|3.7|371|
CSC304|Internship Training|0|6|2|371|
CSC311|Data Structures and Algorithms|3|2|3.7|205|
CSC321|Computer Architecture & Organisation II|3|2|3.7|328|CSC222
CSC322|Modern Operating Systems|3|2|3.7|207|
CSC324|Modern Operating Systems|3|2|3.7|209|
CSC352|Graphics|3|3|2.7/3.7/4|205|
CSC371|Database Design II|3|2|3.7|205|CSC272
CSC392|Practices in Software Engineering I|3|2|3.7|205|
CSC393|Systems Analysis and Design|3|2|3.7|361|
CSC400|Project|0|6|2|371|
CSC401|Special Topics in Computer Science|3|2|3.7|328|
CSC402|Research Project|0|3|2|361|
CSC411|Integrative Programming and Technologies|3|2|3.7|371|
CSC421|System administration and maintenance|3|2|3.7|361|
CSC431|Computer Networks I|3|2|3.7|205|
CSC432|Computer Networks II|3|2|3.7|328|
CSC433|Web Technology and Development|3|3|4|205|
CSC444|Survey of Programming Languages|3|3|4|328|
CSC461|Security I|3|2|3.7|367|
CSC462|Security II|3|2|3.7|371|
CSC464|Digital Forensics|3|2|3.7|371|
CSC466|IT Auditing|3|2|3.7|371|
CSC471|Data Mining|3|2|3.7|364|
CSC491|Practices in Software Engineering II|3|3|4|328|
CSC493|Entrepreneurship and Innovation|3|2|3.7|371|
CSC494|IT Project Management|3|2|3.7|371|
CSC499|Research Project|0|5|2|328|
CSC601|Advanced Software Engineering|2|1|2.7|529|
CSC602|Data Communications and Computer Networks|2|1|2.7|530|
CSC603|Advanced Research Methodology|2|1|2.7|530|
CSC604|Advanced Modeling and Simulation|2|1|2.7|530|
CSC605|Advanced Data Structures and Algorithms|2|1|2.7|530|
CSC607|Evolutionary and Soft computing|2|1|2.7|530|
CSC608|Applied Machine Learning|2|1|2.7|530|
CSC609|Advanced Database Technology and Design|2|1|2.7|530|
CSC611|Advanced Artificial Intelligence|2|1|2.7|530|
CSC612|Data Warehouse and Data Mining Technologies|2|1|2.7|530|
CSC613|Software Auditing and Reporting|2|0|2|530|
CSC614|Web Organization and Applications|2|1|2.7|530|
CSC615|Electronic Commerce Technologies|2|0|2|531|
CSC616|Digital Forensics|2|1|2.7|531|
CSC617|Cyber-Security & Privacy|2|1|2.7|531|
CSC618|Fundamentals of Cyber Competition|2|0|2|531|
CSC620|Data Analytics|2|1|2.7|531|
CSC621|Wireless Network Essentials|2|1|2.7|531|
CSC622|Principles of Data Center Management|2|0|2|531|
CSC624|Advanced Human Computer Interaction|2|1|2.7|530|
CSC625|Information Technologies in Medicine and Tele-health|2|0|2|530|
CSC626|Knowledge Engineering and Expert System|2|1|2.7|530|
CSC627|Clinical Decision Support Systems|2|1|2.7|530|
CSC628|Consumer Health Informatics|2|1|2.7|530|
CSC629|Data Science Fundamentals|2|0|2|531|
CSC631|Advanced Python Programming for Data Science|2|1|2.7|531|
CSC633|Advanced Programming in R|2|1|2.7|531|
CSC634|Healthcare Information Systems Management|2|1|2.7|530|
CSC635|Healthcare Analytics and Data Visualization|2|1|2.7|530|
CSC690|Graduate Seminar in Computer Science|0|2|1.3|530|
CSI100|Introduction to Information Management|3|1|3.3|366|
CSI101|Introduction to Information Science|3|1|3.3|366|
CSI104|Introduction to the Internet and Web Design|2|3|3|366|
CSI105|Introduction to Organizing and Retrieving Information|3|2|3.7|366|
CSI106|Basic Reference Sources and Services|3|1|3.3|366|
CSI111|Introduction to Computer Science|3|3|4|368|
CSI112|Computer Programming I|3|3|4|368|
CSI113|Introduction to Information Technology|3|0|3.3|368|
CSI162|Library Computing|2|3|3|366|
CSI166|Human Information Interaction|3|1|3.3|366|
CSI200|Online Information Retrieval|3|3|4|367|
CSI203|IT Tools and Applications|2|3|3/3.7|367|
CSI205|Probability and Statistics|3|2|3.7|369|
CSI206|Library Practice and Attachment|0|6|2|367|
CSI211|Information and Society|3|0|3|367|
CSI212|Administration and Management of Information Centres|3|0|3|367|
CSI213|Information Seeking and Retrieval|3|2|3.7/4|366|
CSI222|Computer Architecture & Organization I|3|2|3.7|368|
CSI225|Introduction to Information Entrepreneurship|3|0|3|366|
CSI242|Social and Ethical Impact of Information|3|0|3/4|367|
CSI245|Cataloguing and Classification|3|0|3|367|
CSI247|Indexing and Abstracting|3|0|3|367|
CSI252|Collection Development and Management|3|1|3.3|367|
CSI272|Database Design I|3|2|3.7|368|
CSI303|Advanced IT Tools and Applications|3|3|4|367|
CSI306|Professional Attachment|0|6|2|367|
CSI310|Research Methods in Information Science|3|0|3|367|
CSI311|Data Structures and Algorithms|3|2|3.7|369|
CSI323|Introduction to Project management|3|0|3|367|
CSI332|Principles of Data Communications|3|2|3.7|367|
CSI333|Advanced Cataloguing and Classification|3|0|3|367|
CSI343|Information Resources and Services|3|0|3|367|
CSI368|Digital Libraries in their Communities|3|1|3.3|367|
CSI371|Indigenous Knowledge and Communication|3|0|3|367|
CSI374|Foundations of Knowledge Management|3|0|3|367|
CSI380|Organizational Behaviour|3|0|3|367|
CSI393|Systems Analysis and Design|3|2|3.7|369|
CSI401|Marketing of Information Services|3|0|3|367|
CSI403|Knowledge Management|3|0|3|367|
CSI404|Advanced Infopreneurship|3|0|3|367|
CSI406|Organizing Internet Resources|3|3|4|367|
CSI407|Emerging Technologies|3|2|3.7|367|
CSI431|Computer Networks I|3|2|3.7|369|
CSI432|Computer Networks II|3|2|3.7|369|
CSI460|Economics and Politics of Information|3|0|3|367|
CSI461|Security I: Fundamentals and Mechanisms|3|2|3.7|369|
CSI462|Socio-political aspects of information in global context|3|0|3|367|
CSI480|Competitive Intelligence|3|1|3.3|367|
CSI481|Information Policies|3|0|3|367|
CSI499|Research Project|0|5|2|367|
CSS101|Computer Skills Foundation|1|1|1.3|390|
CTE101|Introduction to the Teaching Profession|2|0|2|149|
CTE102|Curriculum Theory|3|0|3|148|
CTE211|Intermediate Financial Accounting I|3|0|3|462|
CTE301|Technology and Skills in Education|0|2|0.7|361|
CTE302|Micro-Teaching Laboratory|0|4|1.3|150|
CTE303|Technology and Skills in Education|0|2|0.7|150|
CTE311|Curriculum Studies in Accounting I|3|0|3|155|
CTE312|Curriculum Studies in Accounting II|3|0|3|156|
CTE313|Curriculum Studies in Business Studies I|3|0|3|155|
CTE314|Curriculum Studies in Business Studies II|3|0|3|156|
CTE315|Curriculum Studies in Economics I|3|0|3|158|
CTE316|Curriculum Studies in Economics II|3|0|3|158|
CTE317|Curriculum Studies in African Languages I|3|0|3|163|
CTE318|Curriculum Studies in African Languages II|3|0|3|163|
CTE319|Curriculum Studies in English I|3|0|3|163|
CTE320|Curriculum Studies in English II|3|0|3|163|
CTE321|Curriculum Studies in Religious Education I|3|0|3|171|
CTE322|Curriculum Studies in Religious Education II|3|0|3|171|
CTE323|Curriculum Studies in History I|3|0|3|161|
CTE324|Curriculum Studies in History II|3|0|3|161|
CTE325|Curriculum Studies in Geography I|3|0|3|161|
CTE326|Curriculum Studies in Geography II|3|0|3|161|
CTE327|Curriculum Studies in Biology I|3|0|3|191|
CTE328|Curriculum Studies in Biology II|3|0|3|191|
CTE329|Curriculum Studies in Chemistry I|3|0|3|191|
CTE330|Curriculum Studies in Chemistry II|3|0|3|191|
CTE331|Curriculum Studies in Mathematics I|3|0|3|194|
CTE332|Curriculum Studies in Mathematics II|3|0|3|194|
CTE333|Curriculum Studies in Physics I|3|0|3|200|
CTE334|Curriculum Studies in Physics II|3|0|3|201|
CTE335|Curriculum Studies in French I|3|0|3|185|
CTE336|Curriculum Studies in French II|3|0|3|185|
CTE337|Curriculum Studies in Computer Science I|3|0|3|205|
CTE338|Curriculum Studies in Computer Science II|3|0|3|205|
CTE401|Laboratory Skills and Techniques|0|3|1|191|
CTE403|School Librarianship|0|3|1|156|
CTE405|Research Writing Seminar|0|3|1|156|
CTE407|Information and Communication Technology in Education|1|3|2|156|
CTE435|Research Writing Seminar|0|3|1|157|
CTE501|/CTE101 Introduction to the Teaching Profession|2|0|2|145|
CTE502|Curriculum Theory|3|0|3|145|
CTE503|/CTE303 Technology and Skills in Education|0|2|0.7|145|
CTE506|Micro-Teaching Laboratory|0|4|1.3|145|
CTE507|Laboratory Skills and Techniques|0|3|1|146|
CTE509|School Librarianship|0|3|1|145|
CTE511|Curriculum Studies in Accounting I|3|0|3|145|
CTE512|Curriculum Studies in Accounting II|3|0|3|145|
CTE513|Curriculum Studies in Business Studies I|3|0|3|145|
CTE514|Curriculum Studies in Business Studies II|3|0|3|145|
CTE515|Curriculum Studies in Economics I|3|0|3|145|
CTE516|Curriculum Studies in Economics II|3|0|3|145|
CTE517|Curriculum Studies in African Languages I|3|0|3|146|
CTE518|Curriculum Studies in African Languages II|3|0|3|146|
CTE519|/CTE319 Curriculum Studies in English I|3|0|3|146|
CTE520|Curriculum Studies in English II|3|0|3|146|
CTE521|Curriculum Studies in Religious Education I|3|0|3|146|
CTE522|Curriculum Studies in Religious Education II|3|0|3|146|
CTE523|Curriculum Studies in History I|3|0|3|146|
CTE524|Curriculum Studies in History II|3|0|3|146|
CTE525|Curriculum Studies in Geography I|3|0|3|146|
CTE526|Curriculum Studies in Geography II|3|0|3|146|
CTE527|Curriculum Studies in Biology I|3|0|3|146|
CTE528|Curriculum Studies in Biology II|3|0|3|146|
CTE529|Curriculum Studies in Chemistry I|3|0|3|146|
CTE530|Curriculum Studies in Chemistry II|3|0|3|147|
CTE531|Curriculum Studies in Mathematics I|3|0|3|146|
CTE532|Curriculum Studies in Mathematics II|3|0|3|147|
CTE533|Curriculum Studies in Physics I|3|0|3|146|
CTE534|Curriculum Studies in Physics II|3|0|3|147|
CTE535|Curriculum studies in French I|3|0|3|146|
CTE536|Curriculum studies in French II|3|0|3|146|
CTE537|Curriculum studies in Computer Science II|3|0|3|146|
CTE538|Curriculum Studies in Computer Science II|3|0|3|147|
CTE601|Curriculum Theory|3|0|3|519|
CTE602|Curriculum Development|3|3|4.3|519|
CTE603|Research on Teaching|3|0|3|519|
CTE605|Advanced Curriculum Studies in African Languages I|3|0|3|519|
CTE606|Advanced Curriculum Studies in African Languages II|3|0|3|519|
CTE607|Advanced Curriculum Studies: English I|3|0|3|519|
CTE608|Advanced Curriculum Studies: English II|3|0|3|519|
CTE609|Advanced Curriculum Studies: Religious Education I|3|0|3|520|
CTE610|Advanced Curriculum Studies:Religious Education II|3|0|3|520|
CTE611|Advanced Curriculum Studies: History I|3|0|3|520|
CTE612|Advanced Curriculum Studies:History II|3|0|3|520|
CTE613|Advanced Curriculum Studies: Geography I|3|0|3|520|
CTE614|Advanced Curriculum Studies: Geography II|3|0|3|520|
CTE615|Advanced Curriculum Studies: Chemistry I|3|0|3|520|
CTE616|Advanced Curriculum Studies: Chemistry II|3|0|3|520|
CTE617|Advanced Curriculum Studies: Business Education I|3|0|3|520|
CTE618|Advanced Curriculum Studies: Business Education II|3|0|3|520|
CTE619|Advanced Curriculum Studies: Mathematics I|3|0|3|520|
CTE620|Advanced Curriculum Studies: Mathematics II|3|0|3|520|
CTE621|Advanced Curriculum Studies: Physics I|3|0|3|520|
CTE631|Curriculum Development, Teaching and Learning for Sustainable Development|3|0|3|520|
CTE632|Classroom Ecology and Observation|3|0|3|521|
CTE633|Language and Communication|3|0|3|520|
CTE634|Educational Assessment: Principles and Practice|3|0|3|521|
CTE636|The Gender-sensitive Curriculum|3|0|3|521|
CTE690|Seminar|0|2|1.3|519|
DAE212|Programme Planning and Management|3|0|3|405|
DEM102|Introduction to Demography|3|0|3|373|
DEM211|Demographic Methods I|3|1|3.3|393|
DEM212|Demographic Methods II|3|1|3.3|393|
DEM213|Collection and Assessment of Demographic Data|3|1|3.3|393|
DEM214|Quantitative Methods in Demography|3|1|3.3|393|
DEM215|Population Dynamics I|3|0|3|393|
DEM216|Population Dynamics II|3|0|3|393|
DEM311|Population Estimates and Projections|3|1|3.3|393|
DEM312|Demography of Eswatini|3|0|3|393|
DEM315|Gender and Reproductive Health|3|0|3|393|
DEM316|Research Techniques|3|0|3|393|
DEM317|Family and Household Demography|3|0|3|394|
DEM319|Population and the Environment|3|0|3|394|
DEM324|Introduction to Statistical Modelling for Demographers|3|0|3|393|
DEM326|Population and Development Planning|3|0|3|394|
DEM327|Indirect Techniques for Fertility Estimation|3|1|3.3|393|
DEM328|Indirect Techniques for Mortality Estimation|3|1|3.3|393|
DEM417|Population Ageing|3|0|3|393|
DEM421|Monitoring and Evaluation of Population Programmes|3|0|3|393|
DEM422|Migration and the Life Course|3|0|3|394|
DEM423|Demography of Labour Force|3|0|3|393|
DEM424|Population and Development|3|0|3|394|
DEM425|Basic Epidemiology for Demographers|3|0|3|393|
DEM426|Population Policies and Programmes|3|0|3|394|
DEM428|Intermediate Epidemiology for Demographers|3|0|3|394|
DEM429|Applied Statistical Analysis for the Social Sciences|3|1|3.3|394|
DEM431|Health Demography|3|0|3|394|
DEM432|Social and Economic Demography|3|0|3|394|
DEM434|Population Health Metrics|3|1|3.3|394|
DEM499|Research Project|0|3|2|393|
ECO101|Principles of Microeconomics|3|0|3|121|
ECO102|Principles of Macroeconomics|3|0|3|121|
ECO104|Principles of Macroeconomics|3|0|3|335|
ECO201|Microeconomics I|3|0|3|122|
ECO202|Microeconomics II|3|0|3|464|
ECO203|Macroeconomics I|3|0|3|122|
ECO204|Macroeconomics II|3|0|3|464|
ECO205|Mathematics for Economists|3|0|3|464|
ECO209|Mathematics for Economists|3|0|3|157|
ECO210|Microeconomics II|3|0|3|158|
ECO212|Macroeconomics II|3|0|3|158|
ECO214|Statistics for Economists|3|0|3|158|STA141
ECO215|Introduction to Personal Finance I|3|0|3|385|
ECO216|Introduction to Personal Finance II|3|0|3|385|
ECO301|Intermediate Microeconomics|3|0|3|159|ECO201 ECO210
ECO302|Intermediate Macroeconomics|3|0|3|159|ECO203 ECO212
ECO303|Development Theory|3|0|3|159|
ECO304|Economic and Social Analysis of Projects|3|0|3|354|
ECO305|Project Development and Financial Analysis|3|0|3|354|
ECO306|Development Problems and Policies|3|0|3|159|
ECO309|Research Methods in Economics|3|0|3|354|
ECO310|Introduction to Econometrics|3|0|3|354|
ECO311|Economic Policy I|3|0|3|385|
ECO312|Economic Policy II|3|0|3|385|
ECO401|Monetary Theory I|3|0|3|159|
ECO402|Monetary Policy|3|0|3|355|
ECO405|Public Finance I|3|0|3|159|
ECO406|Public Finance II|3|0|3|355|
ECO407|Economics of Agriculture|3|0|3|159|
ECO408|Agriculture Policies and Rural Development|3|0|3|355|
ECO409|Labour Economics I|3|0|3|159|
ECO410|Labour Economics II|3|0|3|355|
ECO411|Planning Economics I|3|0|3|159|
ECO412|Planning Economics II|3|0|3|355|
ECO413|Transport Economics I|3|0|3|159|
ECO414|Transport Economics II|3|0|3|355|
ECO415|Industrial Economics I|3|0|3|159|
ECO416|Industrial Economics II|3|0|3|355|
ECO417|International Economics I|3|0|3|159|
ECO418|International Economics II|3|0|3|355|
ECO419|Econometric Methods I|3|0|3|354|
ECO420|Econometric Methods II|3|0|3|355|
ECO421|Structure of the Eswatini Economy I|3|0|3|385|
ECO422|Structure of the Eswatini Economy II|3|0|3|385|
ECO423|Health Economics I|3|0|3|159|
ECO424|Health Economics II|3|0|3|355|
ECO425|Environmental Economics I|3|0|3|159|
ECO426|Environmental Economics II|3|0|3|355|
ECO427|Corporate Finance I|3|0|3|159|
ECO428|Corporate Finance II|3|0|3|355|
ECO499|Research Project|0|3|2|354|
EEE200|Workshop Practice (Coursework)|0|3|1|357|
EEE201|Engineering Mechanics & Materials Science|3|1.5|3.5|356|
EEE202|Thermo f uids|3|1.5|3.5|357|
EEE203|Engineering Graphical Communication|0|3|1|356|
EEE222|Basic Electronics|3|3|4|357|
EEE251|Basic Electrical Engineering|3|3|4|357|
EEE271|Programming Techniques I|3|3|4|357|
EEE272|Programming Techniques II|3|3|4|357|
EEE301|Probability and Statistics|3|0|3|357|
EEE311|Professional Communication|0|3|1|357|
EEE321|Analogue Electronics I|3|1.5|3.5|357|EEE222
EEE323|Digital Systems|3|3|4|357|
EEE324|Introduction to Programmable Arrays and Microcontrollers|3|3|4|357|
EEE331|Signals & Systems I|3|1.5|3.5|357|
EEE332|Signals & Systems II|3|2|3.5/3.7|357|
EEE342|Electromagnetic Fields I|3|1.5|3.5|357|MAT212
EEE352|Fundamentals of Power and Machines|3|3|4|357|
EEE391|Introductory Design Laboratory|0|3|1|357|
EEE411|Professional Practice|2|0|2|357|EEE342
EEE421|Analogue Electronics II|3|1.5|3.5/3.7|357|EEE321
EEE422|Power Electronics|3|1|3.3/3.5|357|
EEE428|Instrumentation Systems|4|1.5|4.5|357|
EEE431|Control Engineering I|3|1|3.3/3.5|357|EEE332
EEE441|Electromagnetic Fields II|3|1|3.3/3.5|357|
EEE442|Communication Systems Principles|3|1.5|3.5|357|EEE332
EEE446|Introduction to Digital Signal Processing|3|1|3.3/3.5|357|
EEE451|Electrical Machines|4|1.5|4.5|357|EEE352
EEE452|Power Systems|4|1.5|4.5|357|
EEE462|Introduction to Aviation system|3|1.5|3.5|359|
EEE491|Electrical and Electronic Design Laboratory I|0|3|1|357|
EEE492|Electrical and Electronic Design Laboratory II|0|3|1|357|
EEE500|Internship and Training|0|3|1|359|
EEE511|Entrepreneurship|3|0|3|357|
EEE512|Engineering Management|3|0|3|358|
EEE514|Air Traffic Management and Data Systems|3|1.5|3.5|360|
EEE521|Solid State Electronics|4|0|4|357|
EEE522|Microelectronic Circuits|4|1.5|4.5|358|
EEE523|Embedded Systems|4|1.5|3.5/4.5|357|
EEE524|Applied Digital Signal Processing|4|1.5|4.5|358|
EEE531|Industrial Control|4|1.5|4.5|357|
EEE532|Intelligent Systems|4|1.5|4.5|358|
EEE533|Control Engineering II|4|1.5|3.5/4.5|357|EEE431
EEE534|Digital control system|3|1.5|3.5|360|
EEE541|Telecommunications & Wireless Systems|4|1.5|4.5|357|
EEE542|Microwave and Optical Systems|4|1.5|4.5|358|
EEE543|Digital Communication Systems|4|1.5|4.5|357|EEE442
EEE544|Antennas & Wave Propagation|4|1.5|3.5/4.5|358|
EEE547|Satellite Communication System|3|1.5|3.5|359|
EEE551|Power Systems Analysis and Operation|4|1.5|4.5|357|
EEE552|Switchgear and Protection|4|1.5|4.5|358|MAT311
EEE554|Power Electronics and Electric Drives|4|1.5|4.5|358|EEE422 EEE451
EEE561|Radio Navigation system|3|1.5|3.5|359|
EEE563|Radar System|3|1.5|3.5|359|
EEE564|Aeronautical Surveillance Systems|3|1.5|3.5|360|
EEE565|Aircraft Electronics|3|1.5|3.5|359|
EEE566|Aircraft f ight dynamics|3|1.5|3.5|360|
EEE569|Aviation Standards, Regulations, Certifications & Human Factors|4|0|4|359|
EEE571|Computer Engineering|4|1.5|4.5|357|
EEE572|Computer Networks|4|1.5|4.5|358|
EEE599|Design Project|0|7.5|5|357|
EFM101|Fundamentals of Education and Developmental Psychology|3|0|3|148|
EFM103|Developmental Psychology|3|0|3|149|
EFM104|Educational Psychology|3|0|3|149|
EFM132|Organization and Management of the Education System in Swaziland|3|0|3|148|
EFM133|Contemporary Issues in Leadership and Management|3|0|3|148|
EFM134|Educational Research Methods|3|0|3|148|
EFM135|Leading and Managing 21st Century Educational Institutions|3|0|3|148|
EFM136|Strategic Planning in Education|3|0|3|148|
EFM137|Policy Planning and Management|3|0|3|148|
EFM138|Introduction to History and Philosophy of Education|3|0|3|148|
EFM139|Educational Technology|3|0|3|148|
EFM140|School Development Planning|3|0|3|148|
EFM210|School and Society|3|0|3|150|
EFM212|Gender in Education|3|0|3|150|
EFM231|Managing Interpersonal Skills and Communication|3|0|3|148|
EFM232|Introduction to Special Education|3|0|3|148|
EFM233|Educational Research Methods|3|0|3|148|
EFM234|International and Comparative Education|3|0|3|148|
EFM235|School Financial Management|3|0|3|148|
EFM236|Introduction to Curriculum Theory and Practice|3|0|3|148|
EFM237|Managing Human Resources in Education|3|0|3|148|
EFM243|School Governance|3|0|3|148|
EFM246|Decision Making in Schools|3|0|3|148|
EFM302|Educational Administration|3|0|3|150|
EFM310|School and Society|3|0|3|459|
EFM311|History and Philosophy of Education|3|0|3|150|
EFM313|Educational Evaluation|3|0|3|150|
EFM314|Educational Research|3|0|3|150|
EFM331|Con f ict Management in Educational Context|3|0|3|148|
EFM332|Ethics and the School Administration|3|0|3|149|
EFM333|Principles of Bookkeeping|3|0|3|148|
EFM334|Human Resource Development in Education|3|2|4|149|
EFM335|Action Research and Managing Innovations in Schools|3|3|4|148|
EFM336|Education Policy, Planning and Practice|3|0|3|149|
EFM337|Fundamentals of Guidance and Counselling in Education|3|0|3|148|
EFM338|Re f ective Practitioner|3|3|4|149|
EFM339|Educational Evaluation|3|0|3|149|
EFM341|Transformational Leadership|3|0|3|211|
EFM342|Managing Educational Institutions as Learning Organizations|3|0|3|149|
EFM399|Research Proposal|0|3|2|149|
EFM401|School Administration|3|0|3|150|
EFM403|Guidance and Counselling in Education|3|0|3|150|
EFM441|Educational Change Management|3|0|3|211|
EFM443|Introduction to Guidance and Counselling|3|0|3|211|
EFM499|Research Project|0|3|2|149|EFM314
EFM503|/EFM103 Developmental Psychology|3|0|3|145|
EFM504|/EFM104 Educational Psychology|3|0|3|145|
EFM505|/EFM401 School Administration|3|0|3|145|
EFM510|/EFM210 School and Society|3|0|3|145|
EFM513|/EFM313 Educational Evaluation|3|0|3|145|
EFM515|Introduction to Educational Research|3|0|3|211|
EFM516|Mini-Research Project in Education|0|3|2|145|
EFM517|Introduction to Guidance and Counselling|2|0|2|145|
EFM601|Quantitative Methods of Research|3|2|4.3|519|
EFM602|Qualitative Methods of Research|3|2|4.3|519|
EFM603|The Beginnings of Administrative Thought|3|0|3|521|
EFM604|Contemporary Approaches to Administration|3|2|4.3|521|
EFM605|Planning Theory and Practice in Education|3|2|4.3|521|
EFM606|Management Theory and Practice in Education|3|0|3|521|
EFM607|Foundations of Guidance and Counselling|3|0|3|521|
EFM608|Group Process and Dynamics in Guidance and Counselling|3|0|3|521|
EFM609|Conventional Counselling Theories and Indigenous Helping Approaches|3|0|3|521|
EFM610|Ethical and Legal Issues in Guidance and Counselling|3|0|3|521|
EFM611|Inclusive Education Philosophy, Theory and Practice|3|2|4.3|522|
EFM612|Appraisal of Individuals in Guidance and Counselling|3|0|3|521|
EFM613|Inclusive Education, Curriculum, Pedagogy, Teaching and Learning|3|0|3|522|
EFM614|Practicum in Counselling|0|3|2|521|
EFM615|Practical School Based Work|0|3|2|522|
EFM616|Inclusive Education Policy|3|0|3|522|
EFM617|Concepts of Learning|3|0|3|521|
EFM618|Theories of Learning|3|0|3|522|
EFM619|Physical, Social and Personality Development of the Child|3|0|3|521|
EFM620|Cognitive and Moral Development of the Child|3|0|3|522|
EFM621|Tools of Measurement and Evaluation|3|0|3|522|
EFM623|Perspectives in Sociology of Education|3|0|3|522|
EFM624|Education and Society|3|0|3|522|
EFM625|Theoretical Perspectives in Sociology of Education|3|0|3|522|
EFM626|Current Themes in Sociology of Education|3|0|3|522|
EFM627|Contemporary Policy Issues in Education|3|0|3|522|
EFM628|Systems & Management of Special Educational Needs|3|0|3|522|
EFM631|Multicultural Issues in Guidance and Counselling|3|0|3|522|
EFM632|Gender Theory in Education|3|0|3|522|
EFM634|Leadership and Change Management in Education|3|0|3|522|
EFM635|Social Psychology|3|0|3|522|
EFM637|Education for Sustainable Development|3|0|3|522|
EFM638|Career Development and Counselling over the life-span|3|0|3|522|
EFM639|Barriers to Learning|3|0|3|522|
EFM640|Programme Development and Delivery|3|0|3|522|
EFM690|Seminar|0|2|1.3|521|
EHS101|Algebra for Health Science|2|0|2/3|222|
EHS102|Calculus for Health Science|2|0|2|222|
EHS103|Physics for Health Science|2|2|2.7|229|
EHS104|Vector Control|2|2|2.7|229|
EHS105|Computing for Health Sciences|1|2|1.7|222|
EHS106|Environmental Physics|2|0|2|229|
EHS107|Introduction to Parasitology|2|2|2.7|222|
EHS108|Principles of Human Anatomy and Physiology|3|1|3.3|229|
EHS111|Chemistry for Health Science|2|2|2.7|222|
EHS112|Organic Chemistry for Health Sciences|2|2|2.7|229|
EHS126|Introduction to Parasitology|3|2|3.7|229|
EHS127|Introduction to Microbiology and Immunology|3|2|2.7/3.7|229|
EHS201|Environmental Chemistry|2|0|2|229|
EHS203|Building Construction Technology I|3|2|3.7|229|
EHS205|On-site Sanitation|3|2|3.7|229|
EHS207|Fundamentals of Epidemiology|3|0|3|229|
EHS209|Instrumental Methods for Environmental Analysis I|3|2|3.7|229|
EHS211|Rural Water Supply|2|2|2.7|229|
EHS212|Fundamentals of Sewage Treatment|2|0|2|229|
EHS214|Environmental Health Law|2|0|2|229|
EHS216|Solid Waste Management|2|0|2|229|
EHS218|Principles of Occupational Safety and Health|2|0|2|229|
EHS220|Communicable Diseases Control|2|0|2|229|
EHS222|Urban Water Treatment|2|2|2.7|229|
EHS224|Instrumental Methods for Environmental Analysis II|3|2|3.7|229|
EHS227|Food Hygiene|2|0|2|229|
EHS228|Meat Hygiene|3|0|3|229|
EHS248|Introduction to air pollution|3|0|3|230|
EHS301|Health Statistics|3|0|3|231|
EHS302|Rodents and Vermin Control|3|0|3|229|
EHS303|Public Health Administration and Management|3|0|3|229|
EHS305|Building Construction Technology II|3|1|2.7/3.3|229|
EHS308|Computer Statistical Packages|1|2|1.7|230|
EHS309|Research Methods|3|0|3|229|
EHS311|Introduction to Human Psychology|2|0|2|229|
EHS313|Environmental Toxicology|2|0|2|231|
EHS317|Occupational Health Service Management I|3|0|3|231|
EHS319|Hydrology|3|0|3|232|
EHS320|Hydraulics|2|2|2.7|232|
EHS321|Food Chemistry|3|2|3.7|234|
EHS323|Food Microbiology|3|2|2.7/3.7|229|
EHS324|Food Safety|2|0|2|229|
EHS326|Housing and Urban Development|3|0|3|229|
EHS327|Water Quality Management I|3|2|3.7|232|
EHS328|Research Proposal Development|0|3|1|230|
EHS330|Environmental Pollution Management|3|2|3.7|229|
EHS331|Environmental Management|3|0|3/3.7|229|
EHS332|Health Risk Assessment|2|0|2|229|
EHS334|Health Promotion|3|0|3|230|
EHS338|Environmental Ecology|3|0|3/3.7|230|
EHS342|Water Resources Management I|3|0|3|232|
EHS344|Food Analysis|3|2|3.7|234|
EHS346|Principles of Dairy Processing|3|2|3.7|234|
EHS348|Food Preservation|3|0|3|234|
EHS350|Water Harvesting|3|0|3|232|
EHS354|Occupational Health Service Management II|3|0|3|231|
EHS360|Nutrition|3|0|3|230|
EHS401|Acoustics and Health|3|0|3|230|
EHS403|Meat Parasitology|2|2|2.7|230|
EHS405|Environmental Health Project Design and Management|3|0|3|230|
EHS407|Food Inspection|2|2|2.7|234|
EHS413|Occupational Health Psychology|2|2|2.7|231|
EHS415|Principles of Ergonomics|2|0|2|231|
EHS417|Radioactivity and Radiation|3|0|3|231|
EHS419|Water Resources Management II|3|0|3|233|
EHS420|Food Preservation|3|0|3|230|
EHS421|Water Quality Management II|3|2|3.7|233|
EHS423|Fermented Foods|2|2|2.7|234|
EHS424|Food Quality Control|3|0|3|230|
EHS425|Sensory Evaluation|3|2|3.7|234|
EHS426|Meat Pathology|3|2|3.7|230|
EHS427|Food Processing|3|0|2/3|230|
EHS428|Food Inspection|2|2|2.7|230|
EHS429|Water Treatment|3|2|3.7|230|
EHS430|Management of Occupational Safety and Health|3|0|3|230|
EHS431|International Health Law|2|0|2|230|
EHS433|Food Ingredients|3|0|3|234|
EHS434|Wastewater Management|3|3|4|231|
EHS436|Fundamentals of Industrial Hygiene|2|2|2.7|231|
EHS438|Water Law and Institutions|3|0|3|233|
EHS439|Safety Management in Mines|3|2|3.7|231|
EHS440|Accident/incident Investigation and Reporting|3|0|3|231|
EHS442|Sustainable Development|3|0|3|233|
EHS445|Environmental Impact assessment and auditing|3|0|3|231|
EHS446|Meat Inspection|0|3|1|230|
EHS448|Environmental Impact Assessment and Auditing|3|0|3|230|
EHS449|Disaster management and emergency response|3|0|3|230|
EHS450|Food Toxicology|3|2|3.7|234|
EHS451|Water Distribution and Sewerage Systems|3|0|3|233|
EHS452|Introduction to GIS and Remote Sensing|3|2|3.7|233|
EHS456|Air Sampling Fundamentals for the Workplace|3|2|3.7|231|
EHS460|Standardisation and Quality Management Systems|3|0|3|230|
EHS462|Food Legislation|3|0|3|234|
EHS499|Research Project|0|3|2|230|
EMF601|Quantitative Methods of Research|3|2|4.3|520|
EMF602|Qualitative Methods of Research|3|2|4.3|519|
ENG102|Introduction to the Study of Literature|3|0|3|280|
ENG111|Grammar I: A Survey of English Grammar|3|0|3|163|
ENG112|Introduction to the Study of Literature|3|0|3|163|
ENG113|Remedial English: Practical Language Use|3|0|3|163|
ENG114|Critical Thinking and Argument|3|0|3|163|
ENG211|Introduction to English Phonetics and Phonology|3|0|3|150|
ENG213|Introduction to English Morphology and Lexical Syntax|3|0|3|150|
ENG214|Grammar II: Introduction to English Syntax and Sentence Meaning|3|0|3|163|
ENG215|Studies in Southern African|3|0|3|176|
ENG216|Studies in Southern African Literature|3|0|3|278|
ENG222|Introduction to English Morphology and Lexical Semantics|3|0|3|163|
ENG223|African Critical Thought|3|0|3|163|
ENG225|A Study of Poetry|3|0|3|163|
ENG226|Studies in Southern African Literature|3|0|3|164|
ENG311|Grammar III: Clause Combining and Text Creation|3|0|3|165|
ENG312|Composition, Writing & Stylistics|3|0|3|150|
ENG313|Modern Critical Theories|3|0|3|165|
ENG314|Conversation Analysis|3|0|3|165|
ENG315|A Study of Drama|3|0|3|165|
ENG316|Research Methodology in|3|0|3|273|
ENG317|The Modern English Novel|3|0|3|174|
ENG318|The Modern English Novel|3|0|3|273|
ENG411|Principles of Sociolinguistics|3|0|3|165|
ENG412|Advanced Studies in the African Novel|3|0|3|273|
ENG413|Principles of Psycholinguistics|3|0|3|165|
ENG414|Advanced Composition:|3|0|3|273|
ENG415|Theatre Arts: Theory of Dramatic Arts|3|0|3|273|
ENG416|Comparative Studies in African/Black Poetry|3|0|3|290|
ENG417|Comparative Studies in African/Black Poetry|3|0|3|273|
ENG499|Research Project|0|3|2|273|
FNS101|Food Science|2|0|3|131|
FNS102|Food Chemistry|2|3|3|134|
FNS201|Principles of Food Engineering|3|0|3|134|
FNS202|Food Machinery and Plant Design|3|2|3.7|134|
FNS203|Human Nutrition|2|0|2|132|
FNS204|Food Nutrient Analysis|2|3|3|134|
FNS206|Community Nutrition|2|3|3|132|
FNS207|Meal Planning and Preparation|2|3|3|132|
FNS208|Food Processing I|2|2|2.7|134|
FNS209|Nutrition and Metabolism|2|0|2|134|
FNS210|Food Service Management & Catering|2|3|3|132|
FNS211|Sensory Evaluation|2|2|2.7|134|
FNS212|Food Microbiology|2|3|3|132|
FNS301|Research Methods|2|2|2.7|134|
FNS305|Product Development & Food Fortification|2|2|2.7|134|
FNS307|Food Processing II|2|3|3|134|
FNS311|Food Quality Assurance & Control|3|0|3|134|
FNS320|Field attachment|0|40|18|134|
FNS401|Seminar in FSNT|0|2|0.7|134|
FNS403|Food Safety & Public Health|2|3|3|132|
FNS404|Fermentation Technology|2|3|3|134|
FNS406|Clinical Nutrition|2|3|3|134|
FNS407|Food Ingredient Technology|2|2|2.7|134|
FNS408|Food Packaging & Transportation|2|3|3|135|
FNS409|Nutritional Epidemiology|3|3|4|134|
FNS410|Process Control & Automation|2|0|2|135|
FNS412|Food Preservation|3|3|4|132|
FNS421|Applied Entrepreneurship|0|3|2|134|
FNS499|Research Project|0|3|2|134|
FNS601|Food Chemistry and Analysis|2|2|3.3|537|
FNS603|Food Microbiology and Safety|2|2|3.3|537|
FNS604|Product and Development Sensory Analysis|2|2|3.3|537|
FNS605|Research Methods and Data Analysis|2|2|3.3|537|
FNS606|Food Quality Assurance and Legislation|2|0|2|537|
FNS607|Food Processing Technology|2|2|3.3|537|
FNS631|Sugar and Confectionery Processing Technology|2|2|3.3|537|
FNS632|Small scale Food Processing Technologies|3|0|3|537|
FNS633|Cereal Science and Technology|2|2|3.3|537|
FNS634|Fruit and Vegetable Processing Technology|2|2|3.3|537|
FNS635|Root Crops and Tuber processing|2|2|3.3|537|
FNS636|Operations Management|2|0|2|537|
FNS690|Seminar|0|2|1.3|537|
FRE101|Intermediate French: Language|3|0|3|184|
FRE102|Advanced French: Grammar|3|0|3|184|
FRE103|Intermediate French: Literature|3|0|3|184|
FRE104|Introduction to Francophone African Literature|3|0|3|184|
FRE105|Comprehension and Literature-I|3|0|3|403|
FRE106|Comprehension and Literature-II|3|0|3|403|
FRE107|Composition-I|3|0|3|403|
FRE108|Composition-II|3|0|3|403|
FRE201|Language and Linguistics-III|3|0|3|403|
FRE202|Stylistics|3|0|3|185|
FRE203|Introduction to Literary Studies: Overview of historical trends in French Literature|3|0|3|185|
FRE204|Cultural Studies: La Francophonie|3|0|3|185|
FRE205|Advanced French: Vocabulary and Translation|3|0|3|185|
FRE206|Comprehension and Literature IV|3|0|3|403|
FRE207|Cultural Studies: La France|3|0|3|185|
FRE208|Composition-IV|3|0|3|403|
FRE301|Written and Oral Composition|3|0|3|185|
FRE302|French Linguistics|3|0|3|185|
FRE303|Business French I: Commercial correspondence|3|0|3|185|
FRE304|French Literature XXth Century: 1900-1960|3|0|3|185|
FRE401|Principles of Sociolinguistics|3|0|3|185|
FRE403|Business French II: Advertising and Commercial Literature|3|0|3|185|
GEP111|Introduction to the Natural Environment|3|3|4|153|
GEP112|Introduction to the Human Environment|3|3|4|153|
GEP211|Elementary Surveying & Cartography|3|4.5|4.5|161|
GEP212|Physical resources|3|3|3/4|330|
GEP215|Climatology|2|2|2.7|365|
GEP217|Introduction to Cartography|2|6|4|363|
GEP218|Elementary Surveying|2|6|4|363|
GEP219|Introduction to Geographic Information Systems|2|6|4|363|
GEP221|Introduction to Geographic Information Systems|3|4.5|4.5|161|
GEP222|Socio-Economic Geography|3|4.5|4.5|161|
GEP224|Statistical Measures and Analysis|3|4.5|4.5|161|
GEP225|Geomorphology I|2|3|3|363|
GEP226|Geomorphology|3|3|3/4|329|
GEP227|Ecology and Conservation|2|3|3|365|
GEP228|Population and Cultural Geography|3|3|4|331|
GEP229|Hydrology|2|2|2.7|365|
GEP232|Water Resources|3|4.5|4.5|196|
GEP234|Urban and Economic Geography|3|4.5|3/4.5|330|
GEP311|Biogeography|3|4.5|4.5|162|
GEP312|Advanced GIS, Remote Sensing and Cartography|3|4.5|4.5|162|
GEP313|Research Methods|3|4.5|4.5|162|
GEP314|Principles of Planning|3|4.5|4.5|162|
GEP315|Agricultural Systems|2|3|3|197|
GEP316|Drainage Basin Studies|3|4.5|4.5|208|GEP232
GEP317|Waste Management Systems|3|3|4|197|
GEP318|Environment and Sustainability Education|3|3|4|330|
GEP319|Soil Science|3|3|4|365|
GEP320|Transport Geography|2|3|3|330|
GEP321|Sustainable Agriculture|2|3|3|365|GEP221
GEP322|Agro-Climatology|2|2|2.7|364|
GEP323|Research Methods in Geography II: Data Collection and Analysis|2|3|3|374|
GEP326|Introduction to Environmental Policy & Planning|2|3|3|364|
GEP327|Introduction to Remote Sensing|2|6|4|363|
GEP328|Environmental and Social Impact Assessment|2|3|3/4|374|
GEP332|Environmental Disaster Management|2|3|3|365|
GEP334|GIS and Spatial Analysis|2|6|4|363|
GEP336|Advanced Geographic Information Systems|2|6|4|363|
GEP411|Spatial Aspects of Rural Development|3|4.5|4.5|162|
GEP412|Environment and Development|3|4.5|4.5|294|
GEP413|Water Resources Planning|3|4.5|3/4/4.5|208|GEP316
GEP414|Spatial Areas Studies|3|4.5|4.5|294|
GEP415|Project Planning and Management|3|0|3|329|
GEP416|Applied Soil Science|2|3|3|329|
GEP417|Advanced Remote Sensing|2|6|4|364|
GEP418|Land Use Planning|3|4.5|3/4.5|331|
GEP419|Hazards, Risks and Vulnerability Analysis|3|4.5|4.5|162|
GEP420|Applied Geographic Information Systems & Remote Sensing|2|6|4|364|
GEP422|Urban Systems & Regional Planning|3|4.5|4.5|331|
GEP423|Environmental Management & Conservation|3|4.5|4.5|366|
GEP424|Resource Management|3|3|4|329|
GEP426|Climate Change|2|3|3|329|
GEP427|Geographic Information Standards and Practices|3|0|3|364|
GEP499|Research Project|0|5|2|294|
GEP601|Environmental Management and Resource Economics|3|0|3|535|
GEP602|Development, Urban Systems and the Environment|3|0|3|535|
GEP604|Land and Water Resources Planning and Management|3|0|3|535|
GEP606|Environmental Geomorphology|3|0|3|535|
GEP607|Geographical Information Systems|3|2|4.3|535|
GEP608|GEP Research Techniques|3|0|3|535|
GEP632|Climate Change and Environment|3|0|3|537|
GEP690|Seminar|0|2|1.3|535|
GNS100|Fundamentals of Nursing|2|1|2.3|222|
GNS102|Fundamentals of Nursing Practicum|0|7|2.1/2.3/2.7|225|
GNS104|Introduction to Parasitology for Nurses|3|2|3.7|235|
GNS110|Introduction to Psychology|2|0|2|235|
GNS112|Organic and Biochemistry for Nurses|2|3|3|235|
GNS113|HIV Prevention, Infection and Management of AIDS|2|0|2|145|
GNS115|Human Anatomy and Physiology I|2|1|2.3/3.3|222|
GNS116|Human Anatomy and Physiology II|2|1|2.3/3.3|222|
GNS120|Sociology for Health|2|0|2|235|
GNS203|Nutrition and Dietetics|3|1|3.3|235|
GNS207|Health Assessment I|3|1|3.3|235|
GNS208|Pharmacology in Nursing|2|0|2|235|
GNS209|Nursing Ethics, Professional Practice and the Law|3|0|3|235|
GNS210|Introduction to Counselling|2|0|2|235|
GNS211|Adult Medical-Surgical Nursing I|3|1|3.3|235|
GNS212|Health Assessment II|2|1|2.3|235|
GNS213|Adult Medical-Surgical Nursing I Clinical Practicum|0|6|2|235|
GNS215|Health Assessment I Clinical Practicum|0|5|1.7|235|
GNS216|Health Assessment II Clinical Practicum|0|5|1.7|235|
GNS217|Health Promotion|2|0|2|235|
GNS218|Adult Medical-Surgical Nursing II|3|1|3.3|235|
GNS219|Health Promotion Practicum|0|5|1.7|235|
GNS224|Adult Medical-Surgical Nursing II Clinical Practicum|0|6|2|235|
GNS311|Research Methods|3|0|3|235|
GNS312|Statistics for Health Sciences|2|0|2|236|
GNS314|Proposal Development|0|2|1/1.3|235|
GNS316|Unit Management|2|0|2|235|
GNS317|Adult Medical-Surgical Nursing III|3|1|3.3|235|
GNS318|Paediatric Nursing|2|1|2.3|235|
GNS319|Sexual and Reproductive Health|3|1|3.3|235|
GNS320|Palliative and End-of-Life Care|2|1|2.3|236|
GNS322|Paediatric Nursing Clinical Practicum|0|8|2.7|236|
GNS323|Sexual and Reproductive Health Clinical Practicum|0|5|1.7|235|
GNS324|Unit Management Clinical Practicum|0|8|2.7|236|
GNS325|Adult Medical-Surgical Nursing III Clinical Practicum|0|6|2|235|
GNS326|Monitoring and Evaluation|2|0|2|238|
GNS328|Project Management|2|0|2|238|
GNS329|Gender-based violence|2|0|2|237|
GNS331|Disaster Preparedness, Management and Emergency Response|2|1|2/2.3|235|
GNS409|Aspects of Law for Health Practice|3|0|3|499|
GNS417|Common Non-communicable Diseases|2|0|2|238|
GNS423|Health Assessment, Diagnosis and Treatment I|3|4|4.3|499|
GNS424|Health Assessment, Diagnosis and Treatment II|3|2|3.7|499|
GNS426|Health Services Management III|3|0|3|499|
GNS427|Health Services Management IV|3|0|3|499|
GNS430|Advanced Medical/Surgical Nursing I|3|4|4.3|499|
GNS431|Advanced Medical/ Surgical Nursing II|3|4|4.3|499|
GNS470|Peritoneal Dialysis Therapy|3|3|4|240|
GNS471|Renal Function and Failure|3|3|4|240|
GNS472|Renal Transplantation|3|3|4|240|
GNS473|Nursing Care Across the Kidney Disease Trajectory|3|3|4|240|
GNS474|Nephrology Nursing Clinical Practicum|0|28|9.3|240|
GNS475|Haemodialysis Therapy|3|3|4|240|
GNS477|Nephrology Nursing Clinical Practicum|0|21|7|240|
GNS501|Health Services Management V|3|0|3|500|
GNS506|Ethos and Professional Practice|3|0|3|500|
GNS510|Advanced Medical/ Surgical Nursing III|3|4|4.3|499|
GNS511|Advanced Medical/ Surgical Nursing IV|3|4|4.3|500|
GNS512|Theoretical Basis of Nursing I|3|0|3|499|
GNS513|Theoretical Basis of Nursing II|3|0|3|500|
GNS522|Demography for Health Sciences|4|0|4|500|
GNS601|Research Methods in Nursing|3|0|2|524|
GNS603|Pathophysiology|2|1|2.7|524|
GNS606|Pharmacotherapeutics Across the Life Span|3|0|3|524|
GNS607|Family Nurse Practice for the Child and Adolescent|3|3|5|524|
GNS609|Health Economics|2|0|2|524|
GNS610|Monitoring and Evaluation|2|0|2|524|
GNS612|Data Analysis and Interpretation|2|0|2|524|
GNS614|Human Resource Management|2|0|2|524|
GNS618|Family Nurse Practice for the Adult and the Elderly|3|3|5|524|
GNS621|Clinical Teaching in Nursing|2|0|2|524|
GNS622|Common Mental Health Disorders in children and Adults|2|0|2|524|
GNS628|Advanced Health Assessment|2|1|2.7|524|
GNS630|Palliative Care|3|2|4.3|524|
GNS632|Health Informatics|3|0|3|524|
GNS633|Analysis of Health Policy Issues|3|0|3|524|
GNS635|Demography for Health Sciences|3|0|3|524|
GNS636|Emerging Issues in Health|3|0|3|524|
GNS637|Theories in Nursing|3|0|3|524|
GNS638|Biostatistics for Evidence-Based Practice|3|0|3|524|
GNS690|Seminar on Issues of Family Nurse Practice|0|3|2|524|
HIS101|Topics in World History to 1500|3|0|3|153|
HIS102|Aspects of World History to 1800|3|0|3|153|
HIS103|Introduction to the Study of History|3|0|3|160|
HIS104|Themes in Gender History in Southern Africa|3|0|3|160|
HIS211|History of Swaziland from earliest times to 1900|3|0|3|161|
HIS212|History of Swaziland Since 1900|3|0|3|161|
HIS213|Europe from 1789-1870|3|0|3|161|
HIS214|Europe Since 1870|3|0|3|161|
HIS215|Imperialism and Colonialism in Africa up to 1920|3|0|3|161|
HIS216|Globalization, Comparative Colonialism and Decolonisation in Africa|3|0|3|161|
HIS311|Historiography|3|0|3|161|
HIS312|Research Methods in History|3|0|3|161|
HIS313|Pre-independence African Political Thought|3|0|3|274|
HIS314|Postcolonial African Historical Themes|3|0|3|274|
HIS315|Economic History of West Africa to 1900|3|0|3|161|
HIS316|Economic History of West Africa since 1900|3|0|3|161|
HIS317|History of North Africa from Earliest Times to 1800|3|0|3|274|
HIS318|History of North Africa since 1800|3|0|3|274|
HIS319|Contemporary African Historical Themes to 1945|3|0|3|274|
HIS320|Contemporary African Historical Themes since 1945|3|0|3|274|
HIS321|Introduction to the History of Colonial Latin America|3|0|3|161|
HIS322|Themes in the History of Nineteenth Century Latin America|3|0|3|274|
HIS323|The Middle East in World History from the Birth of Herzl’s Zionist Movement to 1947|3|0|3|274|
HIS324|The Middle East in International Relations since 1948|3|0|3|274|
HIS411|Economy and Society in Southern Africa to the South African War|3|0|3|161|
HIS412|Economy and Society in Southern Africa since 1900|3|0|3|274|
HIS415|Colonial Historical Developments in Central Africa|3|0|3|274|
HIS416|Historical Developments in Independent Central Africa|3|0|3|274|
HIS417|Early East African History to Colonialism|3|0|3|161|
HIS418|Historical Developments in Independent East Africa|3|0|3|274|
HIS419|Liberation Movements in Africa|3|0|3|274|
HIS420|Post Liberation Movements in Africa|3|0|3|274|
HIS421|Themes in the History of Comparative Industrialization|3|0|3|274|
HIS422|Comparative Industrialization|3|0|3|274|
HIS423|History of the United States of America 1865-1920|3|0|3|274|
HIS424|History of the United States of America since 1920|3|0|3|274|
HIS425|Russian History from 1861 to the Birth of the Soviet Union|3|0|3|274|
HIS426|History of the Soviet Union since 1924|3|0|3|274|
HIS499|Research Project|0|3|2|274|
HIS601|Research Methods in History|3|0|3|513|
HIS602|Themes in the Colonial and Post-colonial History of Swaziland|3|0|3|514|
HIS604|Themes in the Historiography of Southern Africa|3|0|3|514|
HIS605|Introduction to the Historiography of Southern Africa|3|0|3|514|
HIS606|Comparative Labour History|3|0|3|514|
HIS607|Comparative History of Revolutions|3|0|3|514|
HIS608|Text Analysis in History|3|0|3|514|
HIS631|Economic History of Africa in Early Historical Times|3|0|3|514|
HIS632|Economic History of Africa in Post-colonial Times|3|0|3|514|
HIS633|Comparative History of Slavery: Ancient and New World Slavery|3|0|3|514|
HIS634|Comparative History of Slavery: Slavery in Africa|3|0|3|514|
HIS635|Theory and History of Capitalism and Imperialism|3|0|3|514|
HIS636|Politics in Africa since 1945|3|0|3|514|
HIS637|Comparative History of the Peasantry|3|0|3|514|
HIS638|Gender and Society in Africa|3|0|3|514|
HIS690|Seminar in Historical Topics|0|2|1.3|514|
HRT101|Principles of Horticulture|3|2|3.7|115|
HRT102|Organic Farming|3|2|3.7|115|
HRT203|Plant Propagation and Nursery Management|3|2|3.7|115|
HRT204|Vegetable Production|3|2|3.7|112|
HRT206|Floriculture|3|2|3.7|115|
HRT301|Horticultural Research Methods|2|2|2.7|115|
HRT303|Tropical and Sub-tropical Fruit Production|2|2|2.7|112|
HRT305|Vegetable and Fruit Production|2|2|2.7|108|
HRT402|Plant Biotechnology|2|2|2.7|112|
HRT403|Ornamental Horticulture|2|2|2.7|110|
HRT404|Post-harvest Technology|2|2|2.7|116|
HRT405|Greenhouse Management|2|2|2.7|116|
HRT406|Hydroponics|2|2|2.7|116|
HRT408|Seminar in Horticulture|0|2|0.7|116|
HRT410|Temperate Fruit and Nut Production|2|2|2.7|116|
HRT412|Landscape Design|2|2|2.7|110|
HRT414|Seed Science|2|2|2.7|112|
HRT421|Applied Entrepreneurship|0|3|2|116|AEM309
HRT499|Research Project|0|3|2|116|HRT301
HRT601|Vegetable Science|2|2|3.3|538|
HRT602|Post-Harvest Technology|2|2|3.3|538|
HRT603|Biotechnology of Horticultural Crops|2|2|3.3|534|
HRT604|Tropical and Sub-tropical Fruit Science|2|2|3.3|538|
HRT605|Research Methods and Experimental Designs|3|2|4.3|538|
HRT606|Floriculture|2|2|3.3|538|
HRT631|Seed Science|3|2|4.3|538|
HRT632|Herbs, Spices and Traditional Vegetables|3|2|4.3|538|
HRT633|Ornamental Horticulture|3|2|4.3|538|
HRT634|Greenhouse Technology and Hydroponics|3|2|4.3|538|
HRT636|Temperate Fruit Science|3|2|4.3|538|
HRT690|Horticultural Science Seminar|0|2|1.3|538|
HS102|Aspects of World History to 1800|3|0|3|169|
HSC113|HIV Prevention, Infection and Management of AIDS|2|0|2|366|
HSC403|Health Systems Research|3|0|3|499|
HSC407|Health Statistics|3|0|3|499|
HSC518|Field Attachment (5 weeks, June-July)|0|4|1|500|
HSC520|Field Attachment (5 weeks, June-July)|0|4|1|501|
HSC599|Research Project|0|3|2|500|
JMC104|History of Media in Swaziland|3|0|3|316|
JMC105|Introduction to Mass Communication|3|0|3|315|
JMC132|Fundamentals of Journalism|2|2|2.7|316|
JMC134|Writing for the Mass Media|2|2|2.7|316|
JMC218|Fundamentals of Economics for Journalists|3|0|3|316|
JMC221|News Writing 2 2 2.7 JMC223 Introduction to Broadcasting|2|2|2.7|316|
JMC231|Mass Communication Theory|3|0|3|316|
JMC238|Introduction to Advertising And Public Relations|2|2|2.7|316|
JMC240|Introduction to Development Communication|2|2|2.7|316|
JMC242|News Reporting|2|2|2.7|316|
JMC244|Media and Human Rights|3|0|3|316|
JMC246|Mass Media and Society|3|0|3|316|
JMC313|Reporting for Radio|2|3|3|316|
JMC325|Reporting for Television|2|3|3|316|
JMC327|Writing for Public Relations|2|3|3|316|
JMC331|Reporting and the Reported|2|3|3|316|
JMC333|Reporting for Print Publications|2|3|3|316|
JMC335|Copywriting|2|3|3|316|
JMC338|Media Relations|2|3|3|317|
JMC340|Radio Production|2|3|3|317|
JMC344|Advertising, Layout & Production|3|0|3|453|
JMC347|Introduction to Mass Communication Research|3|0|3|316|
JMC348|Data Analysis and Report Writing for Mass Communication Research|2|2|2.7|316|
JMC349|Online Journalism|2|2|2.7|316|
JMC350|Media Law and Ethics|2|2|2.7|316|
JMC351|Mass Media|2|2|2.7|316|
JMC352|Feature Writing|2|3|3|317|
JMC353|Development Communication Campaigns|2|2|2.7|316|
JMC354|Advertising Layout and Production|2|3|3|123|
JMC358|Television Production|2|3|3|317|
JMC360|Investigative Reporting and Precision Journalism|2|3|3|316|
JMC407|Advertising Campaigns and Cases|2|3|3|317|
JMC409|Drama Production for Radio and Television|2|3|3|317|
JMC411|Journalism and Advocacy|2|3|3|317|
JMC414|Public Relations Campaigns and Cases|2|3|3|317|
JMC415|Community Broadcasting|2|3|3|317|
JMC416|Station Operations|2|3|3|317|
JMC417|Advertising Research|2|3|3|317|
JMC418|Magazine Editing and Production|2|3|3|317|
JMC419|Sub-Editing and Page Design|2|3|3|317|
JMC422|Newspaper Editing and Production|2|3|3|317|
JMC423|New Media|2|2|2.7|317|
JMC424|Documentary Production for Radio and Television|2|3|3|317|
JMC426|Community Relations|2|3|3|317|
JMC428|Mass Media Management|2|2|2.7/3|213|
JMC430|Data Journalism|2|4|4.8|317|
JMC432|Gender and the Media|2|2|2.7|317|
JMC499|Research Project|0|3|2|317|
LAW036|Introduction to Family Law|3|2|3.7|148|
LAW101|Legal Systems|3|0|3|316|
LAW102|Legal Methods|3|0|3|316|
LAW103|Constitutional Law I|3|0|3|394|
LAW104|Constitutional Law II|3|0|3|395|
LAW105|Principles of Swazi Law and Custom I|3|0|3|394|
LAW106|Principles of Swazi Law and Custom II|3|0|3|395|
LAW107|Roman Law I|3|0|3|394|
LAW108|Roman Law II|3|0|3|395|
LAW201|Criminal Law: General Principles|3|0|3|395|
LAW202|Criminal Law: Specific Offences|3|0|3|395|
LAW203|Law of Contract I|3|0|3|395|
LAW204|Law of Contract II|3|0|3|395|
LAW205|Law of Persons|3|0|3|395|
LAW206|Family Law|3|0|3|395|
LAW207|Interpretation of Statutes|3|0|3|395|
LAW208|Legal Drafting|3|0|3|395|
LAW209|Law of Property I|3|0|3|395|
LAW210|Law of Property II|3|0|3|395|
LAW211|Administrative Law I|3|0|3|395|
LAW212|Administrative Law II|3|0|3|409|
LAW213|Commercial Law I|3|0|3|122|
LAW214|Commercial Law II|3|0|3|122|
LAW215|Law and Health Care|3|0|3|397|
LAW216|Law and the Media|3|0|3|397|
LAW217|Principles of Criminology|3|0|3|408|
LAW218|Introduction to Insurance Law|3|0|3|409|
LAW219|Introduction to Tax Law I|3|0|3|409|
LAW220|Introduction to Tax Law II|3|0|3|409|
LAW301|Law of Evidence: General Principles|3|0|3|395|
LAW302|Law of Evidence: Presentation of Evidence|3|0|3|395|
LAW303|Law of Delict I|3|0|3|395|
LAW304|Law of Delict II|3|0|3|395|
LAW305|Sale, Hire Purchase and Suretyship|3|0|3|395|
LAW306|Agency and Partnership|3|0|3|395|
LAW307|Law of Succession|3|0|3|395|
LAW308|Administration of Estates|3|0|3|395|
LAW309|Employment Law|3|0|3|123|
LAW310|Labour Relations Law|3|0|3|123|
LAW311|Company Law I|3|0|3|395|
LAW312|Company Law II|3|0|3|395|
LAW313|Employment Discrimination Law|3|0|3|397|
LAW314|Competition Law|3|0|3|397|
LAW315|Intellectual Property Law|3|0|3|396|
LAW316|Industrial Property Law|3|0|3|397|
LAW401|Civil Procedure|3|0|3|395|
LAW402|Trial Practice|3|0|3|395|
LAW403|Criminal Procedure|3|0|3|395|
LAW404|Insurance and Pensions Law|3|0|3|395|
LAW405|Clinical Legal Education I|0|3|2/4|395|
LAW406|Insolvency and Secured Transactions|3|0|3|395|
LAW407|Negotiable Instruments and Banking Law|3|0|3|395|
LAW409|Public International Law I|3|0|3|395|
LAW410|Law and Development|3|0|3|397|
LAW412|Introduction to Tax Law|3|0|3|397|
LAW413|Environmental Law|3|0|3|397|
LAW414|Public International Law II|3|0|3|395|
LAW415|International Business Transactions|3|0|3|397|
LAW501|Legal Research Paper|0|3|2|396|
LAW503|Clinical Legal Education II|0|3|2/4|396|
LAW504|Notarial Practice|3|1|3.3|396|
LAW505|Conveyancing Principles and Practice|3|0|3|396|
LAW507|Private International Law|3|0|3|396|
LAW509|Jurisprudence I|3|0|3|396|
LAW510|Jurisprudence II|3|0|3|396|
LAW511|Law of Human Rights|3|0|3|396|
LAW513|International and Regional Organisations Law I|3|0|3|397|
LAW514|International and Regional Organisations Law II|3|0|3|397|
LAW515|International Investment Law|3|0|3|396|
LAW516|International Trade Law|3|0|3|396|
LAW518|International Humanitarian Law|3|0|3|397|
LIS100|Introduction to Information Management|3|1|3.3|368|
LIS101|Introduction to Information Science|3|1|3.3|368|
LIS104|Introduction to the Internet and Web Design|2|3|3|368|
LIS105|Introduction to Organizing and Retrieving Information|3|2|3.7|368|
LIS106|Basic Reference Sources and Services|3|1|3.3|368|
LIS166|Human Information Interaction|3|1|3.3|368|
LIS206|Library Practice and Attachment|0|6|2|368|
LIS211|Information and Society|3|0|3|368|
LIS212|Administration and Management of Information Centres|3|0|3|368|
LIS213|Information Seeking and Retrieval|3|2|3.7|368|
LIS225|Introduction to Information Entrepreneurship|3|0|3|368|
LIS242|Social and Ethical Impact of Information|3|0|3|368|
LIS245|Cataloguing and Classification|3|0|3|368|
LIS252|Collection Development and Management|3|1|3.3|368|
LIS306|Professional Attachment|0|6|2|369|
LIS310|Research Methods in Information Science|3|0|3|369|
LIS323|Introduction to Project management|3|0|3|369|
LIS333|Advanced Cataloguing and Classification|3|0|3|369|
LIS343|Information Resources and Services|3|0|3|369|
LIS364|Information Architecture|3|0|3|369|
LIS368|Digital Libraries in their Communities|3|1|3.3|369|
LIS371|Indigenous Knowledge and Communication|3|0|3|369|
LIS374|Foundations of Knowledge Management|3|0|3|369|
LIS401|Marketing of Information Services|3|0|3|369|
LIS403|Knowledge Management|3|2|3.7|369|
LIS404|Advanced Infopreneurship|3|0|3|369|
LIS407|Emerging Technologies|3|2|3.7|369|
LIS460|Economics and Politics of Information|3|0|3|369|
LIS462|Socio-political aspects of information in global context|3|0|3|369|
LIS480|Competitive Intelligence|3|1|3.3|369|
LIS481|Information Policies|3|0|3|369|
LIS499|Research Project|0|5|2|369|
MAT101|Elementary Quantitative Techniques I|3|2|3.7|151|
MAT102|Elementary Quantitative Techniques II|3|2|3.7|152|
MAT107|Algebra, Trigonometry and Analytic Geometry|3|2|3.7|121|
MAT108|Calculus for Business and Social Science|3|2|3.7|121|
MAT111|Algebra, Trigonometry and Analytic Geometry|3|2|3.7|191|
MAT112|Introduction to Calculus|3|2|3.7/4|331|
MAT202|Quantitative Techniques|3|2|3.7|122|
MAT211|Calculus I|3|2|3.7|193|
MAT212|Calculus II|3|2|3.7/4|331|
MAT215|Mathematics for Scientists|3|2|3.7|191|
MAT216|Ordinary Differential Equations|3|2|3.7|193|
MAT221|Linear Algebra|3|2|3.7|193|
MAT231|Foundation of Mathematics|3|2|3.7|193|
MAT256|Dynamics I|3|2|3.7|194|
MAT301|Elementary Quantative Techniques I|3|2|3.7|386|
MAT311|Numerical Analysis I|3|2|3.7|195|
MAT312|Vector Calculus|3|2|3.7|331|
MAT313|Complex Analysis|3|2|3.7|195|
MAT324|Abstract Algebra I|3|2|3.7|195|
MAT331|Real Analysis I|3|2|3.7|195|
MAT340|Mathematical Statistics I|3|2|3.7|195|
MAT411|Numerical Analysis II|3|2|3.7|195|
MAT415|Computational Methods|3|2|3.7|195|
MAT416|Partial Differential Equations|3|2|3.7|332|
MAT418|Optimisation Theory|3|2|3.7|332|
MAT423|Abstract Algebra II|3|2|3.7|332|
MAT434|Metric Spaces|3|2|3.7|332|
MAT441|Mathematical Statistics II|3|2|3.7|332|
MAT442|Mathematics of Finance|3|2|3.7|332|
MAT455|Dynamics II|3|2|3.7|332|
MAT456|Fluid Mechanics|3|2|3.7|332|
MAT499|Research Project|0|5|2|331|
MAT601|Advanced Numerical Analysis|3|1|3.7|538|
MAT602|Research Methods in Mathematics|3|0|3/3.7|539|
MAT603|Optimization|3|1|3.7|538|
MAT604|Financial Derivatives|3|1|3.7|539|
MAT605|Asymptotic Analysis|3|0|3|538|
MAT606|Population Dynamics & Epidemiology|3|1|3.7|538|
MAT607|Spectral Methods for Differential Equations|3|1|3.7|538|
MAT612|Special Topics in Mathematical Modelling|3|1|3.7|538|
MAT620|Graph Theory|3|1|3.7|539|
MAT621|Advanced Analysis|3|0|3|539|
MAT622|Special Topics in Financial Mathematics|3|1|3.7|539|
MAT623|Topology|3|1|3.7|539|
MAT624|Representation Theory|3|1|3.7|539|
MAT625|Functional Analysis|3|1|3.7|539|
MAT626|Algebraic Number Theory|3|1|3.7|539|
MAT631|Environmental Fluid Mechanics|3|0|3|538|
MAT632|Stochastic Differential Equations|3|0|3|538|
MAT633|Advanced Applied Analysis|3|0|3|538|
MAT634|Computational Fluid Dynamics|3|0|3|538|
MAT636|Advanced Mathematical Statistics|3|0|3|538|
MAT690|Seminar|0|2|1.3|538|
MWF306|Introduction to Midwifery|3|0|3|226|
MWF308|Introduction to Midwifery Clinical Practcum|0|8|2.7|226|
MWF401|Foundations of Midwifery|2|0|2|228|
MWF402|Labour with Complications|3|0|3|228|
MWF403|Normal Puerperium and Postnatal Care|3|0|3|228|
MWF404|Emergency Obstetric and Neonatal Care|2|1|2.3|228|
MWF406|Postpartum with Complications|3|0|2/3|236|
MWF407|Normal Pregnancy and Antenatal Care|3|0|3|228|
MWF408|Neonate with Complications|2|0|2|228|
MWF409|Normal Labour and Intrapartum Care|3|0|3|228|
MWF410|Normal Labour and Intrapartum Care|3|0|3|500|
MWF412|Pregnancy with Complications|3|0|3|228|
MWF415|Midwifery Practice I|0|4|1.3/2.7/4.8/5.3|500|
MWF416|Midwifery Practice II|0|16|4.8/5.3|236|
MWF424|Counselling in Midwifery|2|0|2|238|
MWF426|Child Nutrition|2|0|2|238|
MWF443|Community-based Midwifery|3|0|3|228|
MWF445|Professionalism and Management in Midwifery|2|0|2|228|
MWF446|Community Based Midwifery|3|0|3|500|
MWF449|Research Project|0|3|2|236|
MWF452|Applied Research and Evidence-based Practice|2|0|2|240|
MWF499|Research Project|0|3|1/2|228|
MWF501|Postpartum with Complications|3|0|3|501|
MWF502|Labour with Complications|3|0|3|500|
MWF503|Neonate with Complications|2|0|2|501|
MWF504|Emergency Obstetric and Neonatal Care|2|1|2.3|501|
MWF512|Pregnancy with Complications|3|0|3|500|
MWF514|Midwifery Practice II|0|6|1.3/2|500|
MWF601|Research Methods|2|0|2|540|
MWF602|Advanced Leadership and Management|2|0|2|540|
MWF603|Advanced Embryology and Neonatal Science|2|1|2.7|540|
MWF604|Integrated Advanced Midwifery Practicum|0|7|4.9|540|
MWF605|Midwifery Theories, Frameworks and Models|2|0|2|540|
MWF606|Advanced Community-Based Midwifery|2|0|2|540|
MWF607|Midwifery education I|2|0|2|540|
MWF608|Midwifery education II|2|2|3.3|540|
MWF609|Advanced Midwifery Science|3|2|4.3|540|
MWF611|Biostatistics|2|0|2|540|
MWF631|Maternal and Child Nutrition|2|0|2|540|
MWF632|Health Policy, Planning and Financing|2|0|2|530|
MWF634|Bio-ethics|2|0|2|540|
MWF690|Seminar|0|2|1.3|540|
PAD102|Introduction to Public Administration|3|0|3|316|
PAD201|Organisation Theory and Behaviour I|3|0|3|387|
PAD202|Organisation Theory and Behaviour II|3|0|3|387|
PAD203|Public Administration in Africa|3|0|3|387|
PAD204|Administration of Public Enterprises|3|0|3|387|
PAD205|Administration of Non-governmental Organisations|3|0|3|387|
PAD206|Environmental Policy and Management|3|0|3|388|
PAD301|Public Policy Analysis I|3|0|3|387|
PAD302|Public Policy Analysis II|3|0|3|387|
PAD303|Administration of Rural Development|3|0|3|387|
PAD304|Public Human Resource Management|3|0|3|387|
PAD305|Governance: Principles and Practice|3|0|3|387|
PAD306|Corporate Governance|3|0|3|388|
PAD307|Privatisation of Public Enterprises|3|0|3|388|
PAD309|Public Relations|3|0|3|388|
PAD402|Local Government Administration|3|0|3|387|
PAD403|Administration of Development|3|0|3|387|
PAD404|Labour Relations in Swaziland and South Africa|3|0|3|387|
PAD406|Organisational Change and Development|3|0|3|387|
PAD407|Con f ict Resolution|3|0|3|387|
PAD409|Internship in Public Administration|0|3|2|387|
PAD499|Research Project|0|3|2|387|
PED100|Basic Numerical Skills|3|0|3|457|
PED103|Expressive Arts - Dance|2|1|2.3|149|
PED104|Introduction to Health and Physical Education|2|2|2.7|149|
PED105|Selected themes in world history and human Geography|2|0|2|149|
PED106|Introduction to the Study of Religion|2|0|2|149|
PED109|Clothing and Textiles|3|3|4|149|
PED110|Children’s Literature|3|0|3|457|
PED111|Rudiments in the first Language|2|0|2|149|
PED112|An Introduction to Literature and Children’s Literature|2|0|2|149|
PED118|Mathematics I – Introduction to Mathematics|2|0|2|149|
PED123|Science I – Elementary Science|2|2|2.7|149|
PED130|Livestock Production and Protection|2|3|3|149|
PED133|Fundamentals of Early childhood Education|2|0|2|149|
PED136|Development of skills in Early Childhood Education|2|0|2|149|
PED201|Introduction to Teaching Reading|3|0|3|458|
PED203|Second Language Methodology|2|0|2|150|
PED205|Social Studies in the Primary School|2|0|2|150|
PED206|Religious Education in the Primary school|2|0|2|150|
PED212|Expressive Arts – Dance and Drama|2|2|2.7|151|
PED213|Expressive Arts - Music|2|3|3/4|150|
PED219|Food Preparation and Nutrition|2|3|3|150|
PED221|Primary Education Methods: Classroom Management|3|0|3|148|
PED222|Primary Education Methods: Integration|3|0|3|148|
PED225|Mathematics II - Numerical Skills|2|0|2|150|
PED226|Science 11- Physical & Life Sciences|2|2|2.7|150|
PED229|Crop Production and Protection|2|3|3|150|
PED231|Home Management and Health|2|3|3|150|
PED232|Expressive Arts – Drama|2|1|2.3|150|
PED233|Language and Literacy in Early years|2|0|2|150|
PED236|Teaching Methods for Early Childhood Education|3|0|3|150|
PED271|Curriculum Studies: Social Studies (History and GEP)|3|0|3|459|
PED272|Curriculum Studies: Social Studies (Theology and Religious Studies)|3|0|3|459|
PED274|Curriculum Studies in the First Language|3|0|3|150|
PED279|Curriculum Studies in the Second Language|3|0|3|458|
PED302|Individual Needs of Children: Special Education|3|0|2/3|150|
PED310|Expressive Arts - Visual Arts|2|3|3|150|
PED321|Elements of Teacher Education|3|0|3|150|
PED322|Techniques in the Development and Mobilisation of Teaching Resources|0|3|1|152|
PED330|Reading Diagnosis & Remediation I|0|3|1|150|
PED331|Cultural and Creative Arts in Early Childhood Education|3|0|3|154|
PED333|Theories and Practice in Early childhood Education|3|0|3|154|
PED334|Dealing with Behaviour Problems in Early Childhood Education|3|0|3|154|
PED336|Early Childhood Education Materials Development|3|0|3|154|
PED339|Observing and Recording in Early Childhood Education|3|0|3|154|
PED371|Curriculum Studies: Social Studies (History and GEP)|3|0|3|153|
PED372|Curriculum Studies: Social Studies (Theology and Religious Studies)|3|0|3|153|
PED375|Curriculum Studies in the First Language|3|0|3|150|
PED376|Curriculum Studies Mathematics II|3|0|3|151|
PED377|Curriculum Studies: Science II|3|0|3|151|
PED378|Curriculum Studies in the Second Language|2|0|2|150|
PED401|Individual Needs of Children: Early Childhood|3|0|3|150|
PED413|Health and Physical Education|3|3|3/4|150|
PED433|Managing Early Childhood Education Centres|3|0|3|154|
PED439|Exploring the Environment|3|0|3|154|
PED601|Instructional Leadership|3|0|3|523|
PED602|Teaching Language Skills: Curriculum and Assessment in the first language|2|0|2|523|
PED603|Language Education|3|0|3|523|
PED604|Teaching Language Skills: Curriculum and Assessment in the Second Language|3|0|3|523|
PED605|Applied Language Study|3|0|3|523|
PED606|Contexts for Teaching and Learning Language|2|0|2|523|
PED607|Developments in Science Education|3|0|3|523|
PED608|Perspectives of the School Curriculum|2|0|2/3|523|
PED610|Science Technology and Society (STS) Education|3|0|3|523|
PED612|Philosophical Aspects of Science Education|2|0|2|523|
PED631|Professional Development for Teachers|3|0|3|523|
PED632|Trends in Teacher Education|3|0|3|523|
PED633|Post Modernism: Thought and Practice|3|0|3|523|
PED634|Integration Approaches in Primary Education|3|0|3|523|
PED635|Applied Language Study: Assessment of English Language Learners and Development|3|0|3|523|
PED690|Seminar|0|2|1.3|523|
PHY101|Introductory Physics I|3|3|4|152|
PHY102|Introductory Physics II|3|3|4|193|
PHY201|General Laboratory I|0|3|1|200|
PHY202|General Laboratory II|0|3|1|200|
PHY211|Mechanics|3|0|3|200|
PHY221|Electricity and Magnetism|3|0|3|200|
PHY232|Modern Physics and Wave Optics|3|0|3|200|
PHY242|Thermodynamics|3|0|3|200|
PHY271|Mathematical Methods for Physicists|3|0|3|200|
PHY282|Computational Physics I|2|3|3|200|
PHY301|Physics Practicals III|0|3|1|202|
PHY311|Analogue Electronics I|3|3|4|202|
PHY312|Analogue Electronics II|3|3|4|202|PHY311
PHY322|Classical Mechanics|3|0|3|202|PHY211
PHY332|Electromagnetic Theory I|3|0|3|332|PHY221
PHY341|Quantum Mechanics I|3|0|3|202|PHY232
PHY351|Research Methods in Physics|2|0|2|202|
PHY401|General Physics Practicals IV|0|3|1|202|
PHY402|Practicals in Physics V|0|3|1|333|
PHY411|Digital Electronics I|3|3|4|332|
PHY412|Solid State Physics|3|0|3|333|
PHY422|Digital Electronics II|3|3|4|333|
PHY441|Nuclear Physics|3|0|3|202|PHY341
PHY461|Statistical Physics and Thermodynamics|3|0|3|202|
PHY482|Computational Physics II|2|3|3|333|PHY282
PHY491|Theoretical Physics|3|0|3|333|
PHY492|Introduction to Relativity|3|0|3|333|
PHY493|Quantum Mechanics II|3|0|3|333|
PHY494|Laser Physics|2|1|2.3|333|
PHY496|Industrial Physics|2|1|2.3|333|
PHY499|Research Project|0|5|2|332|
PHY601|Advanced Computational Physics|2|3|4|529|
PHY602|Tools of High Performance Computing|0|6|4|529|
PHY603|Computational Statistical Methods|2|3|4|529|
PHY604|Advanced Statistical Physics|3|0|3|529|
PHY605|Research Methods in Physics|0|2|1.3|529|
PHY606|Quantum Computing|3|0|3|529|
PHY607|Advanced Quantum Mechanics|3|0|3|529|
PHY608|Ethics and Law in Science|2|0|2|529|
PHY631|Advanced Condensed Matter Physics|3|0|3|529|
PHY632|Computational Nanoscience|2|2|3.3|529|
PHY633|Special Topics in Atomic and Molecular physics|3|0|3|529|
PHY634|Special Topics in Theoretical Physics|3|0|3|529|
PHY635|Energy and Environmental Physics|3|0|3|529|
PHY636|Numerical Weather Predictions|2|3|4|529|
PHY690|Seminar|0|2|1.3|529|
POL101|Introduction to Political Science|3|0|3|148|
POL201|Modern Political Theory|3|0|3|386|
POL202|Politics and Administration in Swaziland|3|0|3|386|
POL203|Contemporary African Politics|3|0|3|386|
POL204|Politics and Development|3|0|3|386|
POL205|Gender and Public Policy|3|0|3|386|
POL206|Politics of Labour in Southern Africa|3|0|3|386|
POL207|State and Civil Society|3|0|3|316|
POL209|Media and Politics|3|0|3|386|
POL301|International Relations Theory|3|0|3|386|
POL302|African International Relations|3|0|3|386|
POL303|Comparative Politics|3|0|3|316|
POL304|International Organisations|3|0|3|386|
POL305|Political Economy of Southern Africa|3|0|3|386|
POL306|Contemporary China and South East Asia|3|0|3|386|
POL307|Diplomacy|3|0|3|386|
POL310|Parliamentary Procedure and Practice|3|0|3|386|
POL401|Political Philosophy|3|0|3|386|
POL402|Democracy, Political Parties and Elections|3|0|3|386|
POL403|International Political Economy|3|0|3|386|
POL404|African Political Thought|3|0|3|386|
POL406|Foreign Policy Analysis|3|0|3|386|
POL407|Women and Politics in Africa|3|0|3|386|
POL408|Principles and Lessons on Leadership|3|0|3|387|
POL409|Security and Development|3|0|3|386|
POL410|Civil-Military Relations|3|0|3|387|
POL412|Modern Ideologies|3|0|3|387|
POL499|Research Project|0|3|2|386|
POR101|Language and Linguistics-I|3|0|3|404|
POR102|Language and Linguistics-II|3|0|3|404|
POR103|Conversational Skills-I|3|0|3|404|
POR104|Conversational Skills-II|3|0|3|404|
POR106|Comprehension and Literature-II|3|0|3|404|
POR107|Composition-I|3|0|3|404|
POR108|Composition-II|3|0|3|404|
POR201|Language and Linguistics-III|3|0|3|404|
POR202|Language and Linguistics-IV|3|0|3|404|
POR203|Conversational Skills-III|3|0|3|404|
POR204|Conversational Skills-IV|3|0|3|404|
POR205|Comprehension and Literature III|3|0|3|404|
POR206|Comprehension and Literature IV|3|0|3|404|
POR207|Composition-III|3|0|3|404|
POR208|Composition-IV|3|0|3|404|
SOC111|Introduction to Sociology I|3|0|3|316|
SOC112|Introduction to Sociology II|3|0|3|316|
SOC113|Cultural Antropology|3|0|3|388|
SOC203|Southern Africa Regional Study|3|0|3|389|
SOC204|Social Stratification|3|0|3|388|
SOC206|New Directions in the Study of Family and Kinship|3|0|3|389|
SOC207|Social Psychology|3|0|3|388|
SOC209|Technology and Industrial Development|3|0|3|389|
SOC211|Sociology of Rural Development|3|0|3|388|
SOC212|Globalisation and Society|3|0|3|388|
SOC214|Sociology of Deviance and Crime|3|0|3|388|
SOC215|Community and Society|3|0|3|388|
SOC216|Criminology|3|0|3|389|
SOC217|Culture of Peace|3|0|3|389|
SOC218|Social Institutions|3|0|3|389|
SOC219|Sociology of Communications and the Media|3|0|3|389|
SOC220|Society and the Environment|3|0|3|389|
SOC222|Self and Society|3|0|3|389|
SOC224|Sociology of Childhood and Adolescence|3|0|3|389|
SOC302|Sociology of Emotions|3|0|3|389|
SOC303|Sociology of Education|3|0|3|389|
SOC304|Urban Sociology|3|0|3|389|
SOC305|Patterns of Industrial Development|3|0|3|388|
SOC306|Political Sociology|3|0|3|389|
SOC311|Qualitative Social Research Methods|3|0|3|386|
SOC312|Quantitative Social Research Methods|3|0|3|386|
SOC313|Classical Sociological Theory|3|0|3|388|
SOC314|Contemporary Sociological Theory|3|0|3|389|
SOC315|Sexual Orientation in Contemporary Society|3|0|3|389|
SOC316|Environmental Sociology|3|0|3|389|
SOC318|Sociology of Ageing|3|0|3|389|
SOC319|Economy and Society|3|0|3|389|
SOC321|Food and Social Order|3|0|3|389|
SOC412|Sociology of the Body|3|0|3|389|
SOC414|Sociology of Science|3|0|3|389|
SOC415|Sociology of Culture|3|0|3|389|
SOC417|Sociology of Work and Organisations|3|0|3|389|
SOC418|Sociology of Health and Illness|3|0|3|389|
SOC419|Sociology of Tourism|3|0|3|389|
SOC421|Industrial Relations in Swaziland|3|0|3|389|
SOC422|Contemporary Social Movements|3|0|3|389|
SOC423|Social Change and Development|3|0|3|389|
SOC426|Gender Mainstreaming|3|0|3|389|
SOC427|People in Places|3|0|3|389|
SOC429|Sociology of Developing Societies|3|0|3|389|
SOC431|Medical Sociology|3|0|3|389|
SOC499|Research Project|0|3|2|389|
STA131|Descriptive Statistics|3|1|3/3.3|121|
STA141|Introduction to Statistics|3|0|3/3.3|352|
STA206|Statistical Data Processing|3|1|3.3|353|
STA211|Probability Theory I|3|1|3.3|352|
STA212|Probability Theory II|3|1|3.3|353|
STA213|Mathematics for Statisticians|3|1|3.3|352|
STA215|General Linear Models|3|1|3.3|352|
STA220|Inferential Statistics|3|0|3|122|
STA223|Statistics and Society|3|1|3.3|392|
STA232|Statistical Inference I|3|1|3.3|353|
STA241|The National Statistical System|3|0|3|392|
STA302|Statistical Inference II|3|1|3.3|353|
STA303|Stochastic Processes|3|1|3.3|353|
STA305|Sampling Theory|3|1|3.3|353|
STA306|Time Series Analysis|3|1|3.3|353|
STA309|Reliability Theory|3|1|3.3|393|
STA311|Distribution Theory|3|1|3.3|393|
STA312|Risk Theory I|3|1|3.3|393|
STA314|Generalized Linear Models and Categorical Data Analysis|3|1|3.3|353|
STA317|Operations Research|3|1|3.3|393|
STA321|Statistical Computing|3|1|3.3|353|
STA322|Research Data Management|3|1|3.3|393|
STA323|Actuarial Statistics|3|1|3.3|393|
STA324|Survey Methods|3|1|3.3|393|
STA407|Design and Analysis of Experiments|3|1|3.3|353|
STA408|Operations Research II|3|1|3.3|353|
STA410|Multivariate Statistics|3|1|3.3|353|
STA412|Risk Theory ΙΙ|3|1|3.3|393|
STA413|Statistical LearningTheory|3|1|3.3|353|
STA417|Statistical Quality Control|3|1|3.3|353|
STA418|Survival Analysis|3|1|3.3|353|
STA420|Monitoring and Evaluation|3|1|3.3|353|
STA422|Machine and Deep Learning|3|1|3.3|353|
STA423|Large Data Analysis|3|1|3.3|393|
STA424|Project Management|3|1|3.3|393|
STA425|Spatial Statistics|3|1|3.3|393|
STA426|Bayesian Inference|3|1|3.3|393|
STA428|Selected themes in Biostatistics|3|1|3.3|393|
STA432|Official Economic Statistics|3|1|3.3|393|
STA438|Operations Management|3|1|3.3|392|
STA499|Research Project|0|3|2|353|
SWK101|Introduction to Social Work|3|0|3|390|
SWK102|Methods of Social Work I|3|0|3|390|
SWK103|Fundamentals of Psychology|3|0|3|390|
SWK104|Managing Stress: Principles, and Techniques for Coping, Prevention and Wellness|3|0|3|390|
SWK105|Theories of Social Work|3|0|3|390|
SWK106|Introduction to Gender in Social Work|3|0|3|390|
SWK108|Human Rights and Social Justice|3|0|3|390|
SWK110|Field Practice I|0|9|3|390|
SWK201|Introduction to Social Policy and Social Protection|3|0|3|390|
SWK202|Human Behaviour and the Social Environment|3|0|3|390|
SWK203|Statistics for Social Workers|3|0|3|390|
SWK204|Community Development, Resource Mobilization and Organization|3|0|3|390|
SWK205|Introduction to Philosophical Logic|3|0|3|390|
SWK206|Law in Social Work|3|0|3|390|
SWK207|Social Work Ethics, Principles and Values|3|0|3|390|
SWK208|Field Practice II|0|9|3|390|
SWK209|Multicultural Social Work|3|0|3|390|
SWK210|Counselling in Social Work|3|0|3|390|
SWK211|Methods of Social Work II|3|0|3|390|
SWK212|School Social Work|3|0|3|390|
SWK213|Qualitative Social Work Research Methods|3|0|3|390|
SWK214|Health Care Social Work|3|0|3|390|
SWK215|Social Problems and Social Administration|3|0|3|391|
SWK216|Intrafamilial Sexual Abuse|3|0|3|391|
SWK217|Fundamentals of Social Work and Social Services in Africa|3|0|3|391|
SWK218|Child Welfare Legislation, Policy and Practice|3|0|3|391|
SWK219|Social Welfare and Social Services|3|0|3|391|
SWK220|Interpersonal Communication in Social Work|3|0|3|391|
SWK301|Rural and Urban Social Work|3|0|3|390|
SWK302|Quantitative Social Work Research Methods|3|0|3|391|
SWK303|Social Work and Drug/Substance Abuse|3|0|3|390|
SWK304|Rehabilitation Social Work|3|0|3|391|
SWK305|Working with Families, Children and Adolescents|3|0|3|390|
SWK306|Field Practice III|0|9|3|391|
SWK307|Forensic Social Work|3|0|3|390|
SWK308|Crises Intervention and management|3|0|3|391|
SWK309|Social Work in Africa and Contemporary Issues|3|0|3|390|
SWK310|Social Work and Diversity|3|0|3|391|
SWK311|Social Work with Organizations and Institutions|3|0|3|390|
SWK312|Social work with Vulnerable Groups|3|0|3|391|
SWK313|Social Work with Groups|3|0|3|390|
SWK314|Families and Family Therapy|3|0|3|391|
SWK315|Social Work with the Chronically Ill and Dying|3|0|3|391|
SWK316|Service Delivery Systems and Independent Living|3|0|3|391|
SWK317|Social Work with Women|3|0|3|391|
SWK318|Community Orientation to Disability Issues|3|0|3|391|
SWK319|Issues in Clinical Social Work|3|0|3|391|
SWK401|Gerontology Social Work|3|0|3|391|
SWK402|Criminal Justice and Correctional Administration|3|0|3|391|
SWK403|Advanced Social Policy Analysis|3|0|3|391|
SWK404|Disaster Preparedness, Management and Recovery|3|0|3|391|
SWK405|Case Management|3|0|3|391|
SWK406|Field Practice IV|0|12|4|391|
SWK407|Social Development|3|0|3|391|
SWK408|Population Migration and Refugees|3|0|3|391|
SWK409|Project Planning, Management and Evaluation|3|0|3|391|
SWK410|Grief, Loss and Bereavement|3|0|3|391|
SWK411|Organizational Management and Leadership|3|0|3|391|
SWK413|Introduction to Epidemiology|3|0|3|391|
SWK415|Contemporary Issues in Adoption and Fster Care|3|0|3|391|
SWK417|Entrepreneurship Skills for Social Workers|3|0|3|391|
SWK499|Research Project in Social Work|0|3|2|391|
TAD101|Art and Design|2|3|3|135|
TAD102|Apparel Construction I|2|3|3|131|
TAD103|Art and Design|2|3|3|135|
TAD201|Textile Care|2|0|2|135|
TAD202|Operation and Maintenance of Sewing Machines|2|3|3|135|
TAD206|Fabric Construction|2|3|3|135|
TAD207|Visual Merchandising|2|3|3|135|
TAD208|Fashion and Creative Illustration|0|4|1.3|135|
TAD209|Accessories Designing|1|3|2|135|
TAD210|Principles of Marketing and Retailing|3|0|3|135|
TAD212|Dress and Human Behaviour|2|0|2|135|
TAD214|Apparel Pattern Design|2|3|3|132|
TAD215|Apparel Construction II|2|2|2.7|132|TAD102
TAD217|Textile Science|3|2|3.7|135|
TAD219|Creative Textiles|2|3|3|132|
TAD301|Research Methods|2|2|2.7|135|
TAD303|Garment Technology|2|3|3|135|
TAD307|Pattern Technology|2|3|3|135|
TAD309|Apparel Construction III|2|3|3|132|TAD214 TAD215
TAD320|Field Attachment|0|40|18|135|
TAD401|Seminar in TADM|0|2|0.7|136|
TAD402|Contemporary Textiles|2|0|2|136|
TAD403|Quality Control and Assurance in Textiles|2|3|3|136|
TAD407|Tailoring|2|3|3|132|
TAD409|Basic Draping|2|3|3|136|
TAD410|Textile Dyeing and Printing|2|3|3|136|
TAD411|Colour Measurement|2|0|2|136|
TAD412|Eco-Drape Designs|2|3|3|136|TAD409
TAD413|Product Development and Exhibition|2|3|3|136|
TAD421|Applied Entrepreneurship|0|3|2|136|AEM309
TAD499|Research Project|0|3|2|136|TAD301
TAD601|Product Development in Textiles|2|2|3.3|540|
TAD602|Yarn and Fabric Production Technology|2|2|3.3|540|
TAD603|Textile Quality Management|3|0|3|540|
TAD604|Apparel Design and Production Enterprise|2|2|3.3|541|
TAD605|Textile Finishing and Printing|2|2|3.3|540|
TAD606|Advanced Computer Integration in Apparel Enterprise|3|2|4.3|541|
TAD608|Textile and Apparel Merchandising|3|0|3|541|
TAD610|Testing and Evaluation of Textiles and Apparel|2|2|3.3|541|
TAD631|Product Development in Apparel|2|2|3.3|541|
TAD633|Technical Textiles|3|0|3|541|
TAD634|Advanced Textile Science|3|0|3|541|
TAD690|Textile Science & Technology Seminar|0|2|1.3|540|
TRS102|The Jewish and Christian Sacred Texts|3|0|3|170|
TRS103|Introducing the Study of Religion|3|0|3|170|
TRS111|Religion in Swaziland|3|0|3|153|
TRS112|A History of Biblical Interpretation|3|0|3|170|
TRS113|New Religious Movements|3|0|3|170|
TRS114|The Bible and the Literary Imagination|3|0|3|274|
TRS202|Religious Thought and Social Context|3|0|3|417|
TRS205|Religious Ethics|3|0|3|170|
TRS206|Religious Thought and Social Context|3|0|3|171|
TRS207|Post-biblical Judaism|3|0|3|171|
TRS208|The Gospel Traditions|3|0|3|171|
TRS221|Women in Religion|3|0|3|171|
TRS222|Biblical Anthropology|3|0|3|275|
TRS223|The Bible and the Arts|3|0|3|275|
TRS224|Religion, Culture and Identity|3|0|3|172|
TRS225|African Women Theologies|3|0|3|275|
TRS304|Religion, Spirituality and Health|3|0|3|415|
TRS305|Prophecy, Protest and Hope|3|0|3|172|
TRS306|Religion, Spirituality and Health|3|0|3|275|
TRS307|Christian Thought, Past and Present|3|0|3|172|
TRS308|African Religion, Past and Present|3|0|3|172|
TRS331|Apocalypses, Past and Present|3|0|3|275|
TRS332|African Christianity in Swaziland|3|0|3|172|
TRS333|Religion, Con f ict and Peace|3|0|3|172|
TRS334|Research Methods in Religious Studies|3|0|3|275|
TRS335|Theology and Development|3|0|3|275|
TRS336|Recent Themes in African Theology|3|0|3|275|
TRS337|Inter-Church and Interfaith Relations in Swaziland|3|0|3|275|
TRS338|Religion and Ecology|3|0|3|275|
TRS401|Faith and Wisdom in the Jewish Canon|3|0|3|419|
TRS403|World Religions|3|0|3|419|
TRS407|Faith and Wisdom in the Jewish Canon|3|0|3|172|
TRS408|Paul and the New Testament Letters|3|0|3|275|
TRS409|World Religions|3|0|3|153|
TRS412|Modern Trends in Christian Theology|3|0|3|275|
TRS441|Religion and Political Culture in Contemporary Africa|3|0|3|275|
TRS443|The Church in Revolutionary Times, Post Reformation to Present|3|0|3|275|
TRS448|Religion and Science|3|0|3|275|
TRS499|Research Project|0|3|2|275|
URP101|History of Human Settlements And Planning|3|0|3|373|
URP102|Introduction to Land-Use Planning|3|2|3.7|373|
URP201|Planning Theory And Politics I|3|0|3|373|
URP202|Site Layout and Design|2|6|4|374|
URP203|Drawing Skills for Planners|2|6|4|373|
URP204|Computer Aided Drafting and Design|2|6|4|374|
URP205|Planning and Climate Change|3|0|3|373|
URP206|Planning and Cultural Landscapes|3|0|3|374|
URP207|Introduction to Civil and Construction Engineering|2|3|3|373|
URP208|Actor Collaboration|3|0|3|374|
URP209|Land and Property Economics|3|0|3|373|
URP301|Planning Theory and Politics II|3|0|3|374|
URP302|Local Level Planning: Local Economic Development|3|0|3|374|
URP303|Local Level Planning: Institutional Structures, Policies and Processes|3|0|3|374|
URP304|Urban Informal Economy: Theory, Politics and Action|3|0|3|374|
URP305|Urban Design Studio|2|6|4|374|
URP306|Transportation and Infrastructure Planning|3|0|3|374|
URP307|Urban Ecology|3|0|3|374|
URP401|Land and Planning Law|3|0|3|374|
URP402|Regional Planning: Policy and Practice|3|0|3|374|
URP403|Regional Planning: Concepts, Theories and Principles|3|0|3|374|
URP404|Professional Planning Practice and Ethics|3|0|3|374|
URP405|Housing Theory and Policy|3|0|3|374|
URP406|Gender and Development|3|0|3|374|
URP407|Rural Planning and Development:Theory, Policy and Practice|3|0|3|374|
URP499|Integrated Development Planning|2|6|4|374|
`;
