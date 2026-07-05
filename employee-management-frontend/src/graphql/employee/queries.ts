import { gql } from "@apollo/client";

export const GET_EMPLOYEES = gql`

query{

 allEmployees{

  nodes{

    id

    employeeCode

    firstName

    lastName

    gender

    dateOfBirth

    startDate

    phone

    email

    address

    status

    department
    }
  }

 }


`;