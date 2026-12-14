import React from 'react';

export const courseOptions = [
    { value: 'All fields', label: 'All courses' },
    { value: 'Information Technology', label: 'Information Technology' },
    { value: 'Accountancy', label: 'Accountancy' },
    { value: 'Civil Engineering', label: 'Civil Engineering' },
    { value: 'Hospitality Management', label: 'Hospitality Management' },
];

const Categories = ({ value, onChange, options = courseOptions }) => (
    <label className="jobs-category">
        <span className="jobs-visually-hidden">Filter by course</span>
        <select value={value} onChange={(event) => onChange(event.target.value)}>
            {options.map((course) => (
                <option key={course.value} value={course.value}>{course.label}</option>
            ))}
        </select>
    </label>
);

export default Categories;