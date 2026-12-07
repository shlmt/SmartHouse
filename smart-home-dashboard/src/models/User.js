class User{
    constructor({id, username, email, role, coordinates=null, creditCard=null, createdAt=null}) {
        this.id = id
        this.username = username
        this.email = email
        this.role = role
        this.creditCard = creditCard
        this.coordinates = coordinates
        this.createdAt = createdAt
    }
}

export default User