import React, { useMemo, useState } from 'react';
import AccountancyInternship, { accountancyInternships } from '../Components/AccountancyInternship';
import Categories from '../Components/Categories';
import CEInternship, { civilEngineeringInternships } from '../Components/CEInternship';
import HmInternship, { hospitalityInternships } from '../Components/HmInternship';
import ItInternship, { itInternships } from '../Components/ItInternship';
import { filterInternships } from '../Components/InternshipListings';
import SiteHeader from '../Components/SiteHeader';
import StudentLayout from '../Components/StudentLayout';
import './Home.css';

const courses = [
    { category: 'Information Technology', Component: ItInternship, jobs: itInternships },
    { category: 'Accountancy', Component: AccountancyInternship, jobs: accountancyInternships },
    { category: 'Civil Engineering', Component: CEInternship, jobs: civilEngineeringInternships },
    { category: 'Hospitality Management', Component: HmInternship, jobs: hospitalityInternships },
];

const Home = () => {
    const [search, setSearch] = useState('');
    const [category, setCategory] = useState(
        () => localStorage.getItem("selectedCourse") || 'All fields'
    );

    const visibleCourses = useMemo(
        () => courses.filter((course) => category === 'All fields' || course.category === category),
        [category]
    );
    const visibleJobCount = visibleCourses.reduce(
        (count, course) => count + filterInternships(course.jobs, search).length,
        0
    );

    return (
        <main className="jobs-page">
            <SiteHeader active="internships" />

            <section className="jobs-hero">
                <div className="jobs-hero__content">
                    <h1>Find suitable jobs here.</h1>
                </div>
            </section>

            <section className="jobs-content" aria-labelledby="jobs-title">
                <div className="jobs-section-heading">
                    <div>
                        <p className="jobs-eyebrow">OPPORTUNITIES</p>
                        <h2 id="jobs-title">Internships to explore</h2>
        <StudentLayout>
            <>
                <section className="jobs-content" aria-labelledby="jobs-title">
                    <div className="jobs-section-heading">
                        <div>
                            <p className="jobs-eyebrow">OPPORTUNITIES</p>
                            <h2 id="jobs-title">Internships to explore</h2>
                        </div>
                    </div>

                    <div className="jobs-filters">
                        <label className="jobs-search">
                            <span className="jobs-search__icon" aria-hidden="true">⌕</span>
                            <span className="jobs-visually-hidden">Search internships</span>
                            <input
                                type="search"
                                placeholder="Search role, company, or location"
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                            />
                        </label>
                        <Categories value={category} onChange={setCategory} />
                    </div>

                    {visibleJobCount > 0 ? (
                        visibleCourses.map(({ category: courseCategory, Component }) => (
                            <Component key={courseCategory} search={search} />
                        ))
                    ) : (
                        <div className="jobs-empty">
                            <span aria-hidden="true">⌕</span>
                            <h3>No sample internships found</h3>
                            <p>Try a different search or choose another field.</p>
                        </div>
                    )}
                </section>
                <footer className="jobs-footer">TrackIntern <span></span></footer>
            </>
        </StudentLayout>
    );
};

export default Home;