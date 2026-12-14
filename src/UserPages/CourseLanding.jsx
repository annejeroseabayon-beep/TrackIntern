import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./CourseLanding.css";

const courses = [
    "Civil Engineering",
    "Information Technology",
    "Hospitality Management",
    "Accountancy",
];

function CourseLanding() {
    const [selectedCourse, setSelectedCourse] = useState("");
    const navigate = useNavigate();

    const continueToLogin = () => {
        if (!selectedCourse) return;

        localStorage.setItem("selectedCourse", selectedCourse);
        navigate("/Home");
    };

    return (
        <main className="course-landing">
            <section className="course-landing__panel" aria-labelledby="course-title">
                <a className="course-landing__brand" href="/" aria-label="TrackIntern course selection">
                    <span className="course-landing__mark" aria-hidden="true">T</span>
                    <span>TrackIntern</span>
                </a>

                <div className="course-landing__intro">
                    <p className="course-landing__eyebrow">GET STARTED</p>
                    <h1 id="course-title">Choose your course</h1>
                    <p>Select the field you are currently taking to personalize your internship experience.</p>
                </div>

                <div className="course-landing__options" role="radiogroup" aria-label="Available courses">
                    {courses.map((course) => (
                        <button
                            key={course}
                            type="button"
                            role="radio"
                            aria-checked={selectedCourse === course}
                            className={`course-landing__option${selectedCourse === course ? " is-selected" : ""}`}
                            onClick={() => setSelectedCourse(course)}
                        >
                            <span>{course}</span>
                            <span aria-hidden="true" className="course-landing__arrow">›</span>
                        </button>
                    ))}
                </div>

                <button
                    type="button"
                    className="course-landing__continue"
                    disabled={!selectedCourse}
                    onClick={continueToLogin}
                >
                    Continue
                </button>
            </section>
        </main>
    );
}

export default CourseLanding;
