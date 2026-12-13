import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AccountancyInternship, { accountancyInternships } from '../Components/AccountancyInternship';
import Categories from '../Components/Categories';
import CEInternship, { civilEngineeringInternships } from '../Components/CEInternship';
import HmInternship, { hospitalityInternships } from '../Components/HmInternship';
import ItInternship, { itInternships } from '../Components/ItInternship';
import { filterInternships } from '../Components/InternshipListings';
import './Home.css';

const courses = [
    { category: 'Information Technology', Component: ItInternship, jobs: itInternships },
    { category: 'Accountancy', Component: AccountancyInternship, jobs: accountancyInternships },
    { category: 'Civil Engineering', Component: CEInternship, jobs: civilEngineeringInternships },
    { category: 'Hospitality Management', Component: HmInternship, jobs: hospitalityInternships },
];

const getIsAdmin = () => {
    try {
        return JSON.parse(localStorage.getItem('user') || 'null')?.role === 'admin';
    } catch {
        return false;
    }
};

const Home = () => {
    const [search, setSearch] = useState('');
    const [category, setCategory] = useState('All fields');
    const [searchParams, setSearchParams] = useSearchParams();
    const [isAdmin] = useState(getIsAdmin);
    const showCourseRecommendation = searchParams.get('recommend') === '1';

    const visibleCourses = useMemo(
        () => courses.filter((course) => category === 'All fields' || course.category === category),
        [category]
    );
    const visibleJobCount = visibleCourses.reduce(
        (count, course) => count + filterInternships(course.jobs, search).length,
        0
    );

    const chooseCourse = (courseCategory) => {
        setCategory(courseCategory);
        setSearchParams({}, { replace: true });
    };

    return (
        <main className="jobs-page">
            {showCourseRecommendation && (
                <div className="course-recommendation__backdrop">
                    <section
                        className="course-recommendation"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="course-recommendation-title"
                    >
                        <p className="jobs-eyebrow">PERSONALIZED FOR YOU</p>
                        <h2 id="course-recommendation-title">Choose your course</h2>
                        <p className="course-recommendation__description">
                            Select a course to see matching internship recommendations.
                        </p>
                        <div className="course-recommendation__options">
                            {courses.map(({ category: courseCategory }) => (
                                <button
                                    key={courseCategory}
                                    type="button"
                                    onClick={() => chooseCourse(courseCategory)}
                                >
                                    {courseCategory}
                                </button>
                            ))}
                        </div>
                    </section>
                </div>
            )}
            <header className="jobs-header">
                <div className="jobs-brand">
                    <Link className="jobs-brand__mark" to="/profile" aria-label="View my profile">T</Link>
                    <Link to="/Home" aria-label="TrackIntern home">TrackIntern</Link>
                </div>
                <nav className="jobs-nav" aria-label="Main navigation">
                    <Link to="/Home">Internships</Link>
                    <Link to="/users">People</Link>
                    <Link to="/attendance">Attendance</Link>
                    {isAdmin && <Link to="/admin">Admin dashboard</Link>}
                </nav>
            </header>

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
        </main>
    );
};

export default Home;